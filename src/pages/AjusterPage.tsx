import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { scrollContentToTop } from '../lib/contentScroll';
import { Segments } from '../components/AppShell';
import { BackLink, InfoRow } from '../components/Rows';
import { ChoiceList, ErrorBox, EuroInput, Loading, Notice } from '../components/ui';
import { ADJUST_REASONS, type AdjustReason, answersChanged, envelopeChanges, platformActions } from '../domain/adjust';
import { ENVELOPE_LABELS, computeAllocation } from '../domain/allocation';
import {
  type ProfileAnswers,
  RHYTHM_LABELS,
  RULE_LABELS,
  type WithdrawalRhythm,
  type WithdrawalRule,
  formatDate,
  formatEuros,
  stepError,
} from '../domain/profile';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

const RHYTHM_OPTIONS = (Object.keys(RHYTHM_LABELS) as WithdrawalRhythm[]).map((value) => ({ value, label: RHYTHM_LABELS[value] }));
const RULE_OPTIONS = (Object.keys(RULE_LABELS) as WithdrawalRule[]).map((value) => ({ value, label: RULE_LABELS[value] }));
const REASON_OPTIONS = ADJUST_REASONS.map((r) => ({
  value: r.value as AdjustReason,
  label: r.label,
}));

function Editor({ initial }: { initial: ProfileAnswers }) {
  const repo = useRepo();
  const state = useAsync(
    async () => ({
      plan: await repo.getLatestPlan(),
      accounts: await repo.listAccounts(),
    }),
    [repo],
  );
  const [draft, setDraft] = useState<ProfileAnswers>(initial);
  const [part, setPart] = useState<'montant' | 'retraits'>('montant');
  const [reason, setReason] = useState<AdjustReason | undefined>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ReturnType<typeof platformActions> | null>(null);

  const plan = state.data?.plan ?? null;
  const update = (patch: Partial<ProfileAnswers>) => setDraft((d) => ({ ...d, ...patch }));
  const changed = answersChanged(initial, draft);
  // Même rythme : on garde la répartition choisie au plan ; sinon, nouvelle proposition.
  const keptPct = plan?.allocation.pockets.find((p) => p.id === 'retraits')?.pct;
  const allocation = useMemo(
    () =>
      computeAllocation(draft, {
        retraitsPctOverride: draft.rhythm === initial.rhythm && draft.withdrawalDate === initial.withdrawalDate ? keptPct : undefined,
      }),
    [draft, initial, keptPct],
  );

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const accounts = state.data!.accounts;

  if (done) {
    return (
      <div className="space-y-4">
        <BackLink to="/profil" label="Plan" />
        <div className="space-y-4">
          <h1>Profil et plan mis à jour</h1>
          {done.length === 0 ? (
            <p>Rien à changer sur tes plateformes.</p>
          ) : (
            <>
              <p>Il te reste à appliquer ces changements sur tes plateformes :</p>
              <ol className="list-decimal space-y-2 pl-5 text-[15px] marker:font-display marker:text-accent">
                {done.map((a) => (
                  <li key={a.text}>
                    {a.text}
                    {a.warning && <span className="block font-medium text-ink"><span aria-hidden="true">⚠︎ </span>{a.warning}</span>}
                  </li>
                ))}
              </ol>
              <p className="text-sm text-muted">Le point du mois utilisera les nouveaux montants dès maintenant.</p>
            </>
          )}
          {done.some((a) => a.kind === 'ouvrir' || a.kind === 'continuer') ? (
            <Link to="/comptes" className="btn-primary">
              Mes comptes
            </Link>
          ) : (
            <Link to="/plan" className="btn-primary">
              Voir mon plan
            </Link>
          )}
        </div>
      </div>
    );
  }

  const fieldError = stepError('mensuel', { ...draft, confortableIfUnexpected: true }) ?? stepError('retrait', draft);
  const blocking = allocation.alerts.find((a) => a.level === 'bloquant');
  const changes = plan ? envelopeChanges(plan.allocation.pockets, allocation.pockets) : [];
  const actions = plan ? platformActions(plan.allocation.pockets, allocation.pockets, accounts) : [];

  async function save() {
    if (fieldError) return setError(fieldError);
    if (!reason) return setError('Choisis la raison du changement.');
    setSaving(true);
    setError(null);
    try {
      const label = ADJUST_REASONS.find((r) => r.value === reason)!.label;
      const versionId = await repo.validateProfile(draft, label);
      await repo.savePlan(allocation, versionId);
      setDone(actions);
      scrollContentToTop();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <BackLink to="/profil" label="Plan" />
        <h1>Ajuster mon profil</h1>
        <p className="text-muted">Tu vois l’effet sur ton plan avant de valider. Rien n’est vendu.</p>
      </div>
      <Segments
        label="Ce que tu ajustes"
        value={part}
        onChange={setPart}
        options={[
          { value: 'montant', label: 'Montant' },
          { value: 'retraits', label: 'Retraits' },
        ]}
      >
        {part === 'montant' && <EuroInput label="Montant mensuel" value={draft.monthly} onChange={(monthly) => update({ monthly })} />}

        {part === 'retraits' && (
          <section className="space-y-3">
            <p className="font-bold text-ink">À quel rythme ?</p>
            <ChoiceList name="Rythme de retrait" options={RHYTHM_OPTIONS} value={draft.rhythm} onChange={(rhythm) => update({ rhythm })} />
            {draft.rhythm === 'date' && (
              <label className="block space-y-1">
                <span className="text-sm font-medium">Date de retrait</span>
                <input
                  className="input"
                  type="date"
                  value={draft.withdrawalDate ?? ''}
                  onChange={(e) => update({ withdrawalDate: e.target.value || undefined })}
                />
              </label>
            )}
            <p className="pt-2 font-bold text-ink">Que retires-tu à chaque fois ?</p>
            <ChoiceList name="Ce que tu retires" options={RULE_OPTIONS} value={draft.rule} onChange={(rule) => update({ rule })} />
            {draft.rule === 'part_gains' && (
              <label className="block space-y-1">
                <span className="text-sm font-medium">Part des gains à retirer (%)</span>
                <input
                  className="input"
                  inputMode="numeric"
                  value={draft.gainsShare ?? ''}
                  onChange={(e) => {
                    const d = e.target.value.replace(/\D/g, '');
                    update({ gainsShare: d === '' ? undefined : Number(d) });
                  }}
                />
              </label>
            )}
          </section>
        )}
      </Segments>

      {changed && !fieldError && plan && (
        <section className="space-y-3">
          <h2 className="font-display text-[15px] text-muted">Effet sur ton plan</h2>
          <div className="border-t border-line">
            {changes.map((c) => (
              <InfoRow
                key={c.envelope}
                label={ENVELOPE_LABELS[c.envelope]}
                sub={<span className="line-through decoration-muted">{formatEuros(c.before.monthly)} par mois</span>}
                value={<span className="figure text-lg">{formatEuros(c.after.monthly)}</span>}
              />
            ))}
          </div>
          {changes.every((c) => c.before.monthly === c.after.monthly) && (
            <p className="text-[15px] text-body">Les montants par enveloppe ne changent pas.</p>
          )}
          {allocation.alerts.map((a) => (
            <Notice key={a.text} level={a.level}>
              {a.text}
            </Notice>
          ))}
          {actions.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-bold text-ink">Ce que tu devras faire</h3>
              <ol className="list-decimal space-y-2 pl-5 text-[15px] marker:font-display marker:text-accent">
                {actions.map((a) => (
                  <li key={a.text}>
                    {a.text}
                    {a.warning && <span className="block font-medium text-ink"><span aria-hidden="true">⚠︎ </span>{a.warning}</span>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      {changed && (
        <section className="space-y-3 border-t border-line pt-5">
          <h2 className="font-bold text-ink">Pourquoi ce changement ?</h2>
          <ChoiceList name="Raison du changement" options={REASON_OPTIONS} value={reason} onChange={setReason} />
          {(error || fieldError) && <Notice level="bloquant">{error ?? fieldError}</Notice>}
          <button type="button" className="btn-primary" disabled={saving || !!blocking} onClick={() => void save()}>
            {saving ? 'Enregistrement…' : 'Valider ces changements'}
          </button>
        </section>
      )}

      <p className="text-[15px] text-muted">
        Ton rapport au risque, ta situation ou ta fiscalité ont changé ?{' '}
        <Link to="/profil/questionnaire?etape=1" className="btn-link">
          Refaire tout le questionnaire
        </Link>
      </p>
      {plan && <p className="text-[13px] text-muted">Plan actuel validé le {formatDate(plan.createdAt)}.</p>}
    </div>
  );
}

export function AjusterPage() {
  const repo = useRepo();
  const state = useAsync(() => repo.getProfile(), [repo]);
  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const profile = state.data;
  if (!profile || profile.status !== 'validated') {
    return (
      <div className="space-y-4">
        <BackLink to="/profil" label="Plan" />
        <h1>Ajuster mon profil</h1>
        <p>Termine et valide d’abord ton profil.</p>
        <Link to="/profil/questionnaire" className="btn-primary">
          {profile ? 'Reprendre mon profil' : 'Commencer mon profil'}
        </Link>
      </div>
    );
  }
  return <Editor initial={profile.answers} />;
}
