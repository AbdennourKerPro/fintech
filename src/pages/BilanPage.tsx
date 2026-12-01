import { useState } from 'react';
import { Link } from 'react-router-dom';
import { scrollContentToTop } from '../lib/contentScroll';
import { StepFooter, StepNav } from '../components/AppShell';
import { BackLink, InfoRow } from '../components/Rows';
import { TrackingFigures } from '../components/TrackingFigures';
import { ChoiceList, ErrorBox, Loading, Notice } from '../components/ui';
import verification from '../data/fee-verification.json';
import { ENVELOPE_LABELS } from '../domain/allocation';
import type { Platform, VerificationFile } from '../domain/platforms';
import { formatDate, formatEuros } from '../domain/profile';
import {
  type ReviewRecord,
  depositedSince,
  firstFundedOn,
  nextReviewOn,
  rebalanceAdvice,
  splitCheck,
  summarizeTracking,
  toIso,
} from '../domain/tracking';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';
import { regularityText } from './SuiviPage';

const VERIFICATION = verification as VerificationFile;

/** Ce que dit la dernière vérification des tarifs, formulé pour un compte déjà ouvert. */
export function feeCheckText(platform: Platform, file: VerificationFile = VERIFICATION): { level: 'info' | 'attention'; text: string } {
  const result = platform.autoCheck ? file.results[platform.id] : undefined;
  if (result && file.checkedAt) {
    const when = formatDate(file.checkedAt);
    if (result.status === 'ok')
      return {
        level: 'info',
        text: `${platform.name} : tarifs vérifiés sur la page officielle le ${when}, rien n’a changé.`,
      };
    if (result.status === 'changed') {
      return {
        level: 'attention',
        text: `${platform.name} : la page officielle des tarifs a changé (vérification du ${when}). Compare avec ta grille tarifaire dans ton espace client.`,
      };
    }
  }
  return {
    level: 'info',
    text: `${platform.name} : tarifs relevés le ${formatDate(platform.recordedOn)}, pas vérifiables automatiquement. Jette un œil à la grille tarifaire dans ton espace client.`,
  };
}

type Situation = 'pareil' | 'change';

const BILAN_STEPS = ['Où tu en es', 'Ta répartition', 'Les tarifs', 'Et toi'];

const SITUATION_OPTIONS: { value: Situation; label: string; hint?: string }[] = [
  { value: 'pareil', label: 'Rien n’a changé' },
  {
    value: 'change',
    label: 'Quelque chose a changé',
    hint: 'Revenus, montant que tu peux verser, projet, date à laquelle tu veux retirer, épargne de précaution…',
  },
];

export function BilanPage() {
  const repo = useRepo();
  const state = useAsync(
    async () => ({
      plan: await repo.getLatestPlan(),
      accounts: await repo.listAccounts(),
      checkins: await repo.listAllCheckins(),
      reviews: await repo.listReviews(),
      withdrawals: await repo.listWithdrawals(),
    }),
    [repo],
  );
  const [situation, setSituation] = useState<Situation | undefined>();
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<ReviewRecord | null>(null);
  const [step, setStep] = useState(0);

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { plan, accounts, checkins, reviews, withdrawals } = state.data!;
  const summary = summarizeTracking(accounts, checkins, new Date(), withdrawals);
  const start = firstFundedOn(accounts);

  if (!plan || !start || summary.accounts.length === 0) {
    return (
      <div className="space-y-4">
        <BackLink to="/point" label="Ce mois" />
        <h1>Bilan</h1>
        <p>Le premier bilan a lieu 6 mois après ton premier versement.</p>
        <Link to="/" className="btn-primary">
          Retour à l’accueil
        </Link>
      </div>
    );
  }

  const lastReview = reviews[0]?.doneOn ?? null;

  if (saved) {
    return (
      <div className="space-y-4">
        <h1>Bilan enregistré</h1>
        <p>Prochain bilan le {formatDate(nextReviewOn(start, saved.doneOn))}. Le rappel du mois te le signalera.</p>
        {saved.situationChanged ? (
          <>
            <p>Mets maintenant ton profil à jour : tu verras l’effet sur ton plan avant de valider.</p>
            <Link to="/profil/ajuster" className="btn-primary">
              Mettre à jour mon profil
            </Link>
          </>
        ) : (
          <Link to="/suivi" className="btn-primary">
            Voir mon suivi
          </Link>
        )}
      </div>
    );
  }

  const split = splitCheck(plan.allocation.pockets, summary);
  const advice = rebalanceAdvice(split.lines);
  const since = depositedSince(summary, lastReview);

  async function save() {
    if (!situation) return setError('Dis-moi si ta situation a changé.');
    const review: ReviewRecord = {
      doneOn: toIso(new Date()),
      situationChanged: situation === 'change',
      note: note.trim() || null,
      snapshot: {
        deposited: summary.deposited,
        value: summary.value,
        livretA: summary.livretAWithValue,
      },
    };
    setSaving(true);
    setError(null);
    try {
      await repo.saveReview(review);
      setSaved(review);
      scrollContentToTop();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  }

  const intro = lastReview
    ? `${formatEuros(since)} versés depuis ton bilan du ${formatDate(lastReview)}.`
    : `${formatEuros(since)} versés depuis ton premier versement du ${formatDate(start)}.`;
  const go = (i: number) => {
    setStep(i);
    scrollContentToTop();
  };

  return (
    <div>
      <BackLink to="/point" label="Ce mois" />
      <h1>Ton bilan</h1>
      <p className="mb-4 text-muted">{intro}</p>
      <StepNav label="Étapes du bilan" steps={BILAN_STEPS} current={step} onChange={go} />

      {step === 0 && (
        <div className="space-y-3">
          <TrackingFigures summary={summary} />
          <p className="text-[15px] text-muted">{regularityText(summary.monthsDone, summary.monthsDue)}</p>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <div className="border-t border-line">
            {split.lines.map((l) => (
              <InfoRow
                key={l.envelope}
                label={ENVELOPE_LABELS[l.envelope]}
                sub={`Prévu : ${l.plannedPct} %`}
                value={<span className="figure text-xl">{l.actualPct} %</span>}
              />
            ))}
          </div>
          <p className="text-[15px] text-muted">
            Calculée sur {split.basis === 'valeur' ? 'la valeur des comptes' : 'les montants versés'}.
          </p>
          <Notice level={advice ? 'attention' : 'info'}>{advice ?? 'Ta répartition suit le plan : rien à changer.'}</Notice>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          {summary.accounts.map((t) => {
            const check = feeCheckText(t.platform);
            return (
              <Notice key={t.platform.id} level={check.level}>
                {check.text}
              </Notice>
            );
          })}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <p className="font-bold text-ink">Depuis la dernière fois, ta situation a-t-elle changé ?</p>
          <ChoiceList name="Ta situation" options={SITUATION_OPTIONS} value={situation} onChange={setSituation} />
          <label className="block space-y-1">
            <span className="text-[15px] text-body">Une note pour le prochain bilan (facultatif)</span>
            <textarea
              className="input min-h-[4.5rem]"
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Par exemple : prime en mars, à verser en plus"
            />
          </label>
          {error && <Notice level="bloquant">{error}</Notice>}
          <button type="button" className="btn-primary" disabled={saving} onClick={() => void save()}>
            {saving ? 'Enregistrement…' : 'Terminer mon bilan'}
          </button>
        </div>
      )}

      {step < 3 && <StepFooter onBack={step > 0 ? () => go(step - 1) : undefined} onNext={() => go(step + 1)} />}
    </div>
  );
}
