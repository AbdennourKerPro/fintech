import { Link } from 'react-router-dom';
import { ErrorBox, Loading, Notice } from '../components/ui';
import { STATUS_LABELS, STATUS_ORDER, accountsToOpen, daysWaiting, hasExistingAccountFor, nextAccount } from '../domain/accounts';
import { ENVELOPE_LABELS } from '../domain/allocation';
import { guideStepIds } from '../domain/guideTypes';
import { GUIDES } from '../domain/guides';
import { formatDate, formatEuros } from '../domain/profile';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

export function StatusBadge({ status }: { status: keyof typeof STATUS_LABELS }) {
  const done = status === 'alimente';
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
        done
          ? 'bg-brand-50 text-brand-800 dark:bg-stone-800 dark:text-brand-100'
          : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
      }`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function AccountsPage() {
  const repo = useRepo();
  const state = useAsync(
    async () => ({ profile: await repo.getProfile(), plan: await repo.getLatestPlan(), accounts: await repo.listAccounts() }),
    [repo],
  );
  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { profile, plan, accounts } = state.data!;

  if (!plan || !profile) {
    return (
      <div className="card mt-4 space-y-3">
        <h1 className="text-xl font-semibold">Mes comptes</h1>
        <p>Valide d'abord ta répartition : elle dit quels comptes ouvrir.</p>
        <Link to="/plan" className="btn-primary">
          Voir mon plan
        </Link>
      </div>
    );
  }

  const list = accountsToOpen(plan.allocation.pockets, accounts);
  const next = nextAccount(list);

  return (
    <div className="space-y-6 pt-2">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold">Mes comptes</h1>
        <p className="text-stone-600 dark:text-stone-400">
          {next
            ? `Prochaine étape : ${next.platform.envelope === 'pea' ? 'ton PEA' : 'ton assurance-vie'} chez ${next.platform.name}.`
            : 'Tous tes comptes sont ouverts et alimentés. Bravo !'}
        </p>
      </section>

      {list.length > 1 && list[0].platform.envelope === 'pea' && list[0].account.status === 'a_ouvrir' && (
        <Notice level="info">
          Commence par le PEA, même avec un petit versement : c'est la date de son premier versement qui lance le
          compteur des 5 ans.
        </Notice>
      )}

      <ol className="space-y-3">
        {list.map(({ platform, pocket, account }, i) => {
          const guide = GUIDES[platform.id];
          const total = guideStepIds(guide).length;
          const done = account.doneSteps.filter((s) => guideStepIds(guide).includes(s)).length;
          const waiting = daysWaiting(account);
          const existing = hasExistingAccountFor(platform, profile.answers);
          return (
            <li key={platform.id} className="card space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-semibold">
                  {i + 1}. {ENVELOPE_LABELS[platform.envelope]} chez {platform.name}
                </h2>
                <StatusBadge status={account.status} />
              </div>
              <div
                className="h-1.5 rounded-full bg-stone-200 dark:bg-stone-800"
                role="progressbar"
                aria-label={`Avancement ${platform.name}`}
                aria-valuemin={0}
                aria-valuemax={STATUS_ORDER.length - 1}
                aria-valuenow={STATUS_ORDER.indexOf(account.status)}
              >
                <div
                  className="h-1.5 rounded-full bg-brand-700"
                  style={{ width: `${(STATUS_ORDER.indexOf(account.status) / (STATUS_ORDER.length - 1)) * 100}%` }}
                />
              </div>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                {account.status === 'alimente' && account.fundedOn
                  ? `Premier versement de ${formatEuros(account.firstDeposit ?? 0)} le ${formatDate(account.fundedOn)}.`
                  : account.status === 'en_attente'
                    ? `Dossier envoyé${waiting !== null ? ` il y a ${waiting} jour${waiting > 1 ? 's' : ''}` : ''}. ${guide.validationDelay}`
                    : `${done} étape${done > 1 ? 's' : ''} sur ${total}. Ensuite, ${formatEuros(pocket.monthly)} par mois.`}
              </p>
              {existing && (
                <Notice level="attention">
                  Ton profil indique que tu as déjà un PEA : on ne peut en avoir qu'un seul. Garde-le, ou demande son
                  transfert vers {platform.name} pour conserver son ancienneté, plutôt que d'en ouvrir un second.
                </Notice>
              )}
              <Link to={`/comptes/${platform.id}`} className={account.status === 'alimente' ? 'btn-secondary' : 'btn-primary'}>
                {account.status === 'a_ouvrir' ? 'Commencer le guide' : account.status === 'alimente' ? 'Revoir le guide' : 'Continuer'}
              </Link>
            </li>
          );
        })}
      </ol>

      <Link to="/plan" className="btn-link">
        Revoir mon plan
      </Link>
    </div>
  );
}
