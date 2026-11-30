import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
const REASON_OPTIONS = ADJUST_REASONS.map((r) => ({ value: r.value as AdjustReason, label: r.label }));

function Editor({ initial }: { initial: ProfileAnswers }) {
  const repo = useRepo();
  const state = useAsync(async () => ({ plan: await repo.getLatestPlan(), accounts: await repo.listAccounts() }), [repo]);
  const [draft, setDraft] = useState<ProfileAnswers>(initial);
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
      <div className="space-y-4 pt-2">
        <div className="card space-y-3">
          <h1 className="text-xl font-semibold">Profil et plan mis à jour</h1>
          {done.length === 0 ? (
            <p>Rien à changer sur tes plateformes.</p>
          ) : (
            <>
              <p>Il te reste à appliquer ces changements sur tes plateformes :</p>
              <ol className="list-decimal space-y-2 pl-5 text-sm">
                {done.map((a) => (
                  <li key={a.text}>
                    {a.text}
                    {a.warning && <span className="block text-amber-800 dark:text-amber-200">{a.warning}</span>}
                  </li>
                ))}
              </ol>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                Le point du mois utilisera les nouveaux montants dès maintenant.
              </p>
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
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pt-2">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold">Ajuster mon profil</h1>
        <p className="text-stone-600 dark:text-stone-400">
          Change ce qui a bougé : tu vois l’effet sur ton plan avant de valider. Rien n’est vendu.
        </p>
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">Ton montant</h2>
        <EuroInput label="Montant mensuel" value={draft.monthly} onChange={(monthly) => update({ monthly })} />
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">Tes retraits</h2>
        <p className="text-sm font-medium">À quel rythme ?</p>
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
        <p className="text-sm font-medium">Que retires-tu à chaque fois ?</p>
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

      {changed && !fieldError && plan && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Effet sur ton plan</h2>
          <div className="card space-y-2 text-sm">
            {changes.map((c) => (
              <div key={c.envelope} className="flex items-baseline justify-between gap-3">
                <span>{ENVELOPE_LABELS[c.envelope]}</span>
                <span>
                  <span className="text-stone-500 line-through decoration-stone-400">{formatEuros(c.before.monthly)}</span>{' '}
                  <strong>{formatEuros(c.after.monthly)}</strong> / mois
                </span>
              </div>
            ))}
            {changes.every((c) => c.before.monthly === c.after.monthly) && <p>Les montants par enveloppe ne changent pas.</p>}
          </div>
          {allocation.alerts.map((a) => (
            <Notice key={a.text} level={a.level}>
              {a.text}
            </Notice>
          ))}
          {actions.length > 0 && (
            <div className="card space-y-2">
              <h3 className="font-semibold">Ce que tu devras faire</h3>
              <ol className="list-decimal space-y-2 pl-5 text-sm">
                {actions.map((a) => (
                  <li key={a.text}>
                    {a.text}
                    {a.warning && <span className="block text-amber-800 dark:text-amber-200">{a.warning}</span>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      {changed && (
        <section className="card space-y-3">
          <h2 className="font-semibold">Pourquoi ce changement ?</h2>
          <ChoiceList name="Raison du changement" options={REASON_OPTIONS} value={reason} onChange={setReason} />
          {(error || fieldError) && <Notice level="bloquant">{error ?? fieldError}</Notice>}
          <button type="button" className="btn-primary" disabled={saving || !!blocking} onClick={() => void save()}>
            {saving ? 'Enregistrement…' : 'Valider ces changements'}
          </button>
        </section>
      )}

      <p className="text-sm text-stone-600 dark:text-stone-400">
        Ton rapport au risque, ta situation ou ta fiscalité ont changé ?{' '}
        <Link to="/profil/questionnaire?etape=1" className="btn-link">
          Refaire tout le questionnaire
        </Link>
      </p>
      {plan && <p className="text-xs text-stone-500">Plan actuel validé le {formatDate(plan.createdAt)}.</p>}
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
      <div className="card mt-4 space-y-3">
        <h1 className="text-xl font-semibold">Ajuster mon profil</h1>
        <p>Termine et valide d’abord ton profil.</p>
        <Link to="/profil/questionnaire" className="btn-primary">
          {profile ? 'Reprendre mon profil' : 'Commencer mon profil'}
        </Link>
      </div>
    );
  }
  return <Editor initial={profile.answers} />;
}
