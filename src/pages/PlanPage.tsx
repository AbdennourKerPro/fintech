import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ENVELOPE_LABELS, POCKET_LABELS, computeAllocation, type Pocket } from '../domain/allocation';
import { formatDate, formatEuros } from '../domain/profile';
import { ErrorBox, Loading, Notice } from '../components/ui';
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

function PocketCard({ pocket }: { pocket: Pocket }) {
  const isRetraits = pocket.id === 'retraits';
  return (
    <div className="card space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">
          {ENVELOPE_LABELS[pocket.envelope]}
          <span className="ml-2 text-sm font-normal text-stone-500">{POCKET_LABELS[pocket.id]}</span>
        </h3>
        <span className="shrink-0 text-sm text-stone-500">{pocket.pct} %</span>
      </div>
      <p className="text-2xl font-semibold">
        {formatEuros(pocket.monthly)}
        <span className="text-base font-normal text-stone-500"> / mois</span>
      </p>
      {pocket.initial > 0 && <p className="text-sm">+ {formatEuros(pocket.initial)} au départ</p>}
      <p className="text-sm text-stone-600 dark:text-stone-400">
        {isRetraits
          ? `Tu y puiseras à chaque échéance. ${
              pocket.securedPct > 0
                ? `${pocket.securedPct} % sur le fonds en euros (sans risque de baisse), le reste sur des ETF.`
                : 'Investie en ETF.'
            }`
          : 'À ne pas toucher avant ses 5 ans. Investi en ETF diversifiés, les moins chers éligibles.'}
      </p>
    </div>
  );
}

export function PlanPage() {
  const repo = useRepo();
  const state = useAsync(
    async () => ({ profile: await repo.getProfile(), plan: await repo.getLatestPlan() }),
    [repo],
  );
  const [override, setOverride] = useState<number | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const profile = state.data?.profile;
  const plan = state.data?.plan;
  const savedPct = plan?.allocation.pockets.find((p) => p.id === 'retraits')?.pct ?? 0;
  const effectiveOverride = override ?? (plan ? savedPct : undefined);

  const allocation = useMemo(
    () => (profile ? computeAllocation(profile.answers, { retraitsPctOverride: effectiveOverride }) : null),
    [profile, effectiveOverride],
  );

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;

  if (!profile || profile.status !== 'validated' || !allocation) {
    return (
      <div className="card mt-4 space-y-3">
        <h1 className="text-xl font-semibold">Ton plan</h1>
        <p>Ta recommandation se construit à partir de ton profil. Termine-le et valide ta fiche pour la voir.</p>
        <Link to="/profil/questionnaire" className="btn-primary">
          {profile ? 'Reprendre mon profil' : 'Commencer mon profil'}
        </Link>
      </div>
    );
  }

  const blocking = allocation.alerts.some((a) => a.level === 'bloquant');
  const retraitsPct = allocation.pockets.find((p) => p.id === 'retraits')?.pct ?? 0;
  const changedSinceSave = !plan || retraitsPct !== savedPct || plan.allocation.monthly !== allocation.monthly;
  const validatedOn = savedAt ?? (changedSinceSave ? null : plan?.createdAt ?? null);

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
    <div className="space-y-6 pt-2">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold">Ton plan</h1>
        <p className="text-stone-600 dark:text-stone-400">
          Étape 1 sur 3 : dans quelles enveloppes placer tes {formatEuros(allocation.monthly)} par mois.
        </p>
      </section>

      {allocation.alerts.map((a) => (
        <Notice key={a.text} level={a.level}>
          {a.text}
        </Notice>
      ))}

      <section className="space-y-3">
        {allocation.pockets.map((p) => (
          <PocketCard key={p.id} pocket={p} />
        ))}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Pourquoi pour toi</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          {allocation.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Ajuster la répartition</h2>
        <label className="block space-y-2">
          <span className="text-sm">
            Poche « retraits » : <strong>{retraitsPct} %</strong> · Poche « long terme » :{' '}
            <strong>{100 - retraitsPct} %</strong>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={retraitsPct}
            onChange={(e) => setOverride(Number(e.target.value))}
            className="w-full accent-brand-700"
            aria-label="Part de la poche retraits"
          />
        </label>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Plus de « retraits » = plus de souplesse pour tes échéances, mais une fiscalité moins douce que le PEA à long
          terme.
        </p>
        {retraitsPct !== allocation.suggestedRetraitsPct && (
          <button type="button" className="btn-link" onClick={() => setOverride(allocation.suggestedRetraitsPct)}>
            Revenir à la proposition ({allocation.suggestedRetraitsPct} %)
          </button>
        )}
      </section>

      <details className="card">
        <summary className="cursor-pointer font-semibold">Pourquoi ton rythme de retrait change tout</summary>
        <div className="mt-3 space-y-3 text-sm">
          {ENVELOPE_RULES.map((r) => (
            <div key={r.envelope}>
              <p className="font-semibold">{r.envelope}</p>
              <p>Avant 5 ans : {r.before5}.</p>
              <p>Après 5 ans : {r.after5}.</p>
            </div>
          ))}
          <p className="text-stone-500">
            Règles simplifiées ; les taux exacts évoluent avec les lois de finances et seront affichés, datés, lors de
            tes retraits.
          </p>
        </div>
      </details>

      {saveError && <Notice level="bloquant">{saveError}</Notice>}

      <section className="space-y-3">
        {validatedOn ? (
          <Notice level="info">Répartition validée le {formatDate(validatedOn)}.</Notice>
        ) : (
          <button type="button" className="btn-primary" disabled={saving || blocking} onClick={() => void save()}>
            {saving ? 'Enregistrement…' : 'Valider cette répartition'}
          </button>
        )}
        <div className="card space-y-1 opacity-80">
          <p className="font-semibold">Étape 2 : les plateformes</p>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Bientôt : les plateformes sans frais fixes pour chaque enveloppe, avec leurs tarifs vérifiés.
          </p>
        </div>
        <Link to="/profil" className="btn-link">
          Voir ou modifier mon profil
        </Link>
      </section>
    </div>
  );
}
