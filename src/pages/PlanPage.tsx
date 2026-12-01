import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ENVELOPE_LABELS, computeAllocation, type Pocket } from '../domain/allocation';
import { formatDate, formatEuros } from '../domain/profile';
import { PlatformSection } from '../components/PlatformSection';
import { ErrorBox, Loading, Notice } from '../components/ui';
import { PLAN_TABS, Segments, SectionTabs } from '../components/AppShell';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

const ENVELOPE_RULES = [
  {
    envelope: 'PEA',
    before5: 'Un retrait ferme le plan (sauf cas particuliers), et les gains sont imposés',
    after5: 'Retraits partiels sans fermer le plan ; gains exonérés d’impôt sur le revenu (prélèvements sociaux dus)',
  },
  {
    envelope: 'Assurance-vie',
    before5: 'Retraits partiels possibles à tout moment ; gains imposés',
    after5: 'Idem, avec un abattement annuel sur les gains après 8 ans',
  },
];

function PocketRow({ pocket }: { pocket: Pocket }) {
  const isRetraits = pocket.id === 'retraits';
  return (
    <li className="border-b border-stone-800 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-bold">
          {ENVELOPE_LABELS[pocket.envelope]}{' '}
          <span className="font-normal text-stone-400">{isRetraits ? 'pour tes retraits' : 'pour le long terme'}</span>
        </h2>
        <span className="figure shrink-0 text-xl">
          {formatEuros(pocket.monthly)}
          <span className="font-sans text-[15px] font-normal text-stone-400"> / mois</span>
        </span>
      </div>
      <p className="mt-1 text-[15px] text-stone-400">
        {pocket.initial > 0 && `${formatEuros(pocket.initial)} au départ. `}
        {isRetraits
          ? pocket.securedPct > 0
            ? `${pocket.securedPct} % sur le fonds en euros, sans risque de baisse, le reste en ETF.`
            : 'Investie en ETF.'
          : 'À ne pas toucher avant ses 5 ans. ETF diversifiés, les moins chers éligibles.'}
      </p>
    </li>
  );
}

/** La répartition en une barre : lavande pour le PEA, bleu cosmique pour l'assurance-vie. */
function SplitBar({ retraitsPct }: { retraitsPct: number }) {
  return (
    <div className="flex h-4 overflow-hidden rounded-full" aria-hidden>
      <span className="bg-galaxy-lavender" style={{ width: `${100 - retraitsPct}%` }} />
      <span className="bg-brand-600" style={{ width: `${retraitsPct}%` }} />
    </div>
  );
}

export function PlanPage() {
  const repo = useRepo();
  const state = useAsync(
    async () => ({
      profile: await repo.getProfile(),
      plan: await repo.getLatestPlan(),
    }),
    [repo],
  );
  const [override, setOverride] = useState<number | undefined>(undefined);
  const [segment, setSegment] = useState<'repartition' | 'pourquoi' | 'plateformes'>('repartition');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const profile = state.data?.profile;
  const plan = state.data?.plan;
  const savedPct = plan?.allocation.pockets.find((p) => p.id === 'retraits')?.pct ?? 0;
  const effectiveOverride = override ?? (plan ? savedPct : undefined);

  const allocation = useMemo(
    () =>
      profile
        ? computeAllocation(profile.answers, {
            retraitsPctOverride: effectiveOverride,
          })
        : null,
    [profile, effectiveOverride],
  );

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;

  if (!profile || profile.status !== 'validated' || !allocation) {
    return (
      <div className="space-y-4">
        <h1>Plan</h1>
        <SectionTabs items={PLAN_TABS} />
        <p className="text-stone-300">Ta recommandation se construit à partir de ton profil. Termine-le et valide ta fiche pour la voir.</p>
        <Link to="/profil/questionnaire" className="btn-primary">
          {profile ? 'Reprendre mon profil' : 'Commencer mon profil'}
        </Link>
      </div>
    );
  }

  const blocking = allocation.alerts.some((a) => a.level === 'bloquant');
  const retraitsPct = allocation.pockets.find((p) => p.id === 'retraits')?.pct ?? 0;
  const changedSinceSave = !plan || retraitsPct !== savedPct || plan.allocation.monthly !== allocation.monthly;
  const validatedOn = savedAt ?? (changedSinceSave ? null : (plan?.createdAt ?? null));

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      const versionId = await repo.getLatestProfileVersionId();
      const saved = await repo.savePlan(allocation!, versionId);
      state.reload();
      setOverride(undefined);
      setSavedAt(saved.createdAt);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1 className="mb-3">Plan</h1>
      <SectionTabs items={PLAN_TABS} />
      <Segments
        label="Sections du plan"
        value={segment}
        onChange={setSegment}
        options={[
          { value: 'repartition', label: 'Montants' },
          { value: 'pourquoi', label: 'Pourquoi' },
          { value: 'plateformes', label: 'Plateformes' },
        ]}
      >
        {segment === 'repartition' && (
          <div className="space-y-4">
            <p className="text-stone-300">
              Tes <span className="figure">{formatEuros(allocation.monthly)}</span> par mois, répartis en deux enveloppes.
            </p>
            {allocation.alerts.map((a) => (
              <Notice key={a.text} level={a.level}>
                {a.text}
              </Notice>
            ))}
            <ul className="border-t border-stone-800">
              {allocation.pockets.map((p) => (
                <PocketRow key={p.id} pocket={p} />
              ))}
            </ul>
            <label className="block space-y-3">
              <span className="flex justify-between text-[15px]">
                <span>
                  PEA <strong>{100 - retraitsPct} %</strong>
                </span>
                <span>
                  Assurance-vie <strong>{retraitsPct} %</strong>
                </span>
              </span>
              <SplitBar retraitsPct={retraitsPct} />
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={retraitsPct}
                onChange={(e) => setOverride(Number(e.target.value))}
                className="w-full accent-galaxy-lavender"
                aria-label="Part de la poche retraits"
              />
            </label>
            {retraitsPct !== allocation.suggestedRetraitsPct && (
              <button type="button" className="btn-link" onClick={() => setOverride(allocation.suggestedRetraitsPct)}>
                Revenir à la proposition ({allocation.suggestedRetraitsPct} %)
              </button>
            )}
            {saveError && <Notice level="bloquant">{saveError}</Notice>}
            {validatedOn ? (
              <p className="text-[15px] text-stone-400">
                Répartition validée le {formatDate(validatedOn)}.{' '}
                <Link to="/comptes" className="btn-link">
                  Ouvrir mes comptes
                </Link>
              </p>
            ) : (
              <button type="button" className="btn-primary" disabled={saving || blocking} onClick={() => void save()}>
                {saving ? 'Enregistrement…' : 'Valider cette répartition'}
              </button>
            )}
          </div>
        )}

        {segment === 'pourquoi' && (
          <div className="space-y-5">
            <ul className="space-y-3 border-t border-stone-800 pt-4">
              {allocation.reasons.map((r) => (
                <li key={r} className="flex gap-3">
                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-galaxy-lavender" aria-hidden />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t border-stone-800 pt-4 text-[15px]">
              <h2>Pourquoi ton rythme de retrait change tout</h2>
              {ENVELOPE_RULES.map((r) => (
                <p key={r.envelope}>
                  <strong>{r.envelope}</strong>{' '}
                  <span className="text-stone-300">
                    avant 5 ans : {r.before5}. Après : {r.after5}.
                  </span>
                </p>
              ))}
            </div>
          </div>
        )}

        {segment === 'plateformes' && <PlatformSection pockets={allocation.pockets} />}
      </Segments>
    </div>
  );
}
