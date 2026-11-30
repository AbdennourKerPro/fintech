import { STATUS_LABELS, accountsToOpen, nextAccount, platformById } from '../domain/accounts';
import { recommendedPlatform } from '../domain/platforms';
import { Link } from 'react-router-dom';
import { ErrorBox, Loading, Notice } from '../components/ui';
import { POCKET_LABELS, ENVELOPE_LABELS } from '../domain/allocation';
import { STEPS, formatEuros } from '../domain/profile';
import { useRepo } from '../lib/repoContext';
import { firstFundedOn, isReviewDue } from '../domain/tracking';
import { isWithdrawalDue, nextWithdrawalOn, withdrawalSource } from '../domain/withdrawals';
import { useAsync } from '../lib/useAsync';

const LATER = [
  { phase: 7, title: 'Ajuster ton profil', text: 'Changer ton montant ou ton rythme et voir l’effet sur ton plan.' },
];

function NextAction() {
  const repo = useRepo();
  const state = useAsync(
    async () => ({
      profile: await repo.getProfile(),
      plan: await repo.getLatestPlan(),
      accounts: await repo.listAccounts(),
      reviews: await repo.listReviews(),
      withdrawals: await repo.listWithdrawals(),
    }),
    [repo],
  );
  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { profile, plan, accounts, reviews, withdrawals } = state.data!;

  if (!profile) {
    return (
      <div className="card space-y-3">
        <h2 className="text-lg font-semibold">Prochaine étape : ton profil investisseur</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Montant mensuel, rythme de retrait, rapport au risque : une dizaine de questions, environ 10 minutes.
        </p>
        <Link to="/profil/questionnaire" className="btn-primary">
          Commencer mon profil
        </Link>
      </div>
    );
  }

  if (profile.status === 'draft') {
    const step = Math.max(1, Math.min(profile.currentStep, STEPS.length - 2));
    return (
      <div className="card space-y-3">
        <h2 className="text-lg font-semibold">Ton profil est en cours</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Tu t'es arrêté à l'étape {step} sur {STEPS.length - 2}. Tes réponses sont enregistrées.
        </p>
        <Link to="/profil/questionnaire" className="btn-primary">
          Reprendre mon profil
        </Link>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="card space-y-3">
        <h2 className="text-lg font-semibold">Ta recommandation est prête</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Découvre dans quelles enveloppes placer ton argent, et pourquoi.
        </p>
        <Link to="/plan" className="btn-primary">
          Voir ma recommandation
        </Link>
      </div>
    );
  }

  const next = nextAccount(accountsToOpen(plan.allocation.pockets, accounts));
  const reviewDue = isReviewDue(firstFundedOn(accounts), reviews[0]?.doneOn ?? null);
  const source = withdrawalSource(accounts, (id) => platformById(id)?.envelope);
  const withdrawalDue =
    source?.fundedOn != null &&
    isWithdrawalDue(
      nextWithdrawalOn(profile.answers, source.fundedOn, withdrawals.filter((w) => w.platformId === source.platformId).at(-1)?.doneOn ?? null),
    );
  return (
    <div className="card space-y-3">
      {withdrawalDue && (
        <Notice level="attention">
          C’est le moment de ton retrait.{' '}
          <Link to="/retrait" className="font-semibold underline">
            Le préparer
          </Link>
        </Notice>
      )}
      {reviewDue && (
        <Notice level="attention">
          C’est l’heure de ton bilan.{' '}
          <Link to="/bilan" className="font-semibold underline">
            Le faire maintenant
          </Link>
        </Notice>
      )}
      <h2 className="text-lg font-semibold">Ton plan : {formatEuros(plan.allocation.monthly)} par mois</h2>
      <ul className="space-y-1 text-sm">
        {plan.allocation.pockets.map((p) => (
          <li key={p.id} className="flex justify-between gap-3">
            <span>
              {ENVELOPE_LABELS[p.envelope]} chez {recommendedPlatform(p).name}{' '}
              <span className="text-stone-500">({POCKET_LABELS[p.id]})</span>
            </span>
            <strong>{formatEuros(p.monthly)}</strong>
          </li>
        ))}
      </ul>
      {next ? (
        <>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Prochaine étape : {next.platform.envelope === 'pea' ? 'ton PEA' : 'ton assurance-vie'} chez {next.platform.name} (
            {STATUS_LABELS[next.account.status].toLowerCase()}).
          </p>
          <Link to={next.account.status === 'a_ouvrir' ? '/comptes' : `/comptes/${next.platform.id}`} className="btn-primary">
            {next.account.status === 'a_ouvrir' ? 'Ouvrir mes comptes' : 'Continuer'}
          </Link>
        </>
      ) : (
        <p className="text-sm text-stone-600 dark:text-stone-400">Tes comptes sont ouverts et alimentés.</p>
      )}
      {accounts.some((a) => a.status === 'alimente') && (
        <>
          <Link to="/point" className={next ? 'btn-secondary' : 'btn-primary'}>
            Faire mon point du mois
          </Link>
          <Link to="/suivi" className="btn-secondary">
            Mon suivi
          </Link>
        </>
      )}
      <Link to="/plan" className="btn-secondary">
        Voir mon plan
      </Link>
    </div>
  );
}

export function HomePage() {
  return (
    <div className="space-y-6">
      <section className="space-y-1 pt-2">
        <h1 className="text-2xl font-semibold">Bonjour</h1>
      </section>

      <NextAction />

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">À venir</h2>
        <ol className="space-y-3">
          {LATER.map((step) => (
            <li key={step.title} className="card">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-semibold">{step.title}</h3>
                <span className="shrink-0 text-xs text-stone-500">Phase {step.phase}</span>
              </div>
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
