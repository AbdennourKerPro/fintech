import { Link } from 'react-router-dom';
import { TrackingFigures, formatGain } from '../components/TrackingFigures';
import { ErrorBox, Loading, Notice } from '../components/ui';
import { ENVELOPE_LABELS } from '../domain/allocation';
import { formatMonth } from '../domain/checkin';
import { formatDate, formatEuros } from '../domain/profile';
import { type AccountTracking, firstFundedOn, isReviewDue, nextReviewOn, summarizeTracking } from '../domain/tracking';
import { useRepo } from '../lib/repoContext';
import { platformById } from '../domain/accounts';
import { isWithdrawalDue, nextWithdrawalOn, withdrawalSource } from '../domain/withdrawals';
import { useAsync } from '../lib/useAsync';

export function regularityText(done: number, due: number): string {
  if (due === 0) return 'Ton premier mois de versements commence : rendez-vous au point du mois.';
  const base = `${done} versement${done > 1 ? 's' : ''} noté${done > 1 ? 's' : ''} sur ${due} mois prévu${due > 1 ? 's' : ''}, tous comptes confondus.`;
  if (done >= due) return `${base} Parfait, continue comme ça.`;
  if (done >= due * 0.8) return `${base} Très bien : la régularité compte plus que le montant.`;
  return `${base} Si un mois n’a pas été noté, tu peux le rattraper dans le point du mois ; sinon, reprends simplement le mois prochain.`;
}

function AccountCard({ t }: { t: AccountTracking }) {
  const gain = t.value === null ? null : t.value + t.withdrawn - t.deposited;
  return (
    <div className="card space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">
          {ENVELOPE_LABELS[t.platform.envelope]} chez {t.platform.name}
        </h3>
        <span className="shrink-0 text-xs text-stone-500">depuis le {formatDate(t.fundedOn)}</span>
      </div>
      <p className="text-sm">
        {formatEuros(t.deposited)} versés
        {t.withdrawn > 0 && `, ${formatEuros(t.withdrawn)} retirés`}
        {t.value !== null && (
          <>
            {' '}
            · valeur {formatEuros(t.value)} en {formatMonth(t.valueMonth!)} ({formatGain(gain!)})
          </>
        )}
        . Sur un Livret A : {formatEuros(t.livretA)}.
      </p>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        <strong>{formatDate(t.milestone.on)}</strong> : {t.milestone.label}
      </p>
    </div>
  );
}

export function SuiviPage() {
  const repo = useRepo();
  const state = useAsync(
    async () => ({
      accounts: await repo.listAccounts(),
      checkins: await repo.listAllCheckins(),
      reviews: await repo.listReviews(),
      withdrawals: await repo.listWithdrawals(),
      profile: await repo.getProfile(),
    }),
    [repo],
  );
  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { accounts, checkins, reviews, withdrawals, profile } = state.data!;
  const summary = summarizeTracking(accounts, checkins, new Date(), withdrawals);
  const source = withdrawalSource(accounts, (id) => platformById(id)?.envelope);
  const nextOut =
    profile && source?.fundedOn
      ? nextWithdrawalOn(
          profile.answers,
          source.fundedOn,
          withdrawals.filter((w) => w.platformId === source.platformId).at(-1)?.doneOn ?? null,
        )
      : null;
  const start = firstFundedOn(accounts);

  if (!start || summary.accounts.length === 0) {
    return (
      <div className="card mt-4 space-y-3">
        <h1 className="text-xl font-semibold">Mon suivi</h1>
        <p>Le suivi commence une fois un premier compte ouvert et alimenté.</p>
        <Link to="/comptes" className="btn-primary">
          Mes comptes
        </Link>
      </div>
    );
  }

  const lastReview = reviews[0]?.doneOn ?? null;
  const due = isReviewDue(start, lastReview);

  return (
    <div className="space-y-6 pt-2">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold">Mon suivi</h1>
        <p className="text-stone-600 dark:text-stone-400">Chiffres tirés de tes points du mois. Pas de cours en direct, exprès.</p>
      </section>

      {due ? (
        <div className="card space-y-3">
          <h2 className="font-semibold">C’est l’heure de ton bilan</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            10 minutes pour voir où tu en es et vérifier que le plan te va toujours.
          </p>
          <Link to="/bilan" className="btn-primary">
            Faire mon bilan
          </Link>
        </div>
      ) : (
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Prochain bilan le {formatDate(nextReviewOn(start, lastReview))}.{' '}
          <Link to="/bilan" className="btn-link">
            Le faire maintenant
          </Link>
        </p>
      )}

      <TrackingFigures summary={summary} />

      {nextOut && (
        <section className="card space-y-2">
          <h2 className="font-semibold">{isWithdrawalDue(nextOut) ? 'C’est le moment de ton retrait' : 'Ton prochain retrait'}</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {isWithdrawalDue(nextOut)
              ? `Échéance du ${formatDate(nextOut)} : on calcule ensemble les gains à retirer et l’impôt.`
              : `Prévu le ${formatDate(nextOut)}. Tu peux déjà voir ce que ça donnerait aujourd’hui.`}
          </p>
          <Link to="/retrait" className={isWithdrawalDue(nextOut) ? 'btn-primary' : 'btn-secondary'}>
            {isWithdrawalDue(nextOut) ? 'Préparer mon retrait' : 'Voir mon retrait'}
          </Link>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Régularité</h2>
        <Notice level={summary.monthsDone >= summary.monthsDue * 0.8 ? 'info' : 'attention'}>
          {regularityText(summary.monthsDone, summary.monthsDue)}
        </Notice>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Tes comptes</h2>
        {summary.accounts.map((t) => (
          <AccountCard key={t.platform.id} t={t} />
        ))}
      </section>

      {reviews.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Tes bilans</h2>
          <ul className="card space-y-2 text-sm">
            {reviews.map((r) => (
              <li key={r.id ?? r.doneOn}>
                <strong>{formatDate(r.doneOn)}</strong> : {formatEuros(r.snapshot.deposited)} versés
                {r.snapshot.value !== null && `, valeur ${formatEuros(r.snapshot.value)}`}
                {r.situationChanged && ', situation modifiée'}
                {r.note && <span className="block text-stone-600 dark:text-stone-400">« {r.note} »</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link to="/point" className="btn-secondary">
        Faire mon point du mois
      </Link>
    </div>
  );
}
