import { Link } from 'react-router-dom';
import { PLAN_TABS, SectionTabs } from '../components/AppShell';
import { Chevron } from '../components/Rows';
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
      className={`shrink-0 rounded-[5px] px-2 py-0.5 text-[13px] font-semibold ${
        done ? 'bg-accent-surface text-accent' : 'bg-subtle text-body'
      }`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function AccountsPage() {
  const repo = useRepo();
  const state = useAsync(
    async () => ({
      profile: await repo.getProfile(),
      plan: await repo.getLatestPlan(),
      accounts: await repo.listAccounts(),
    }),
    [repo],
  );
  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { profile, plan, accounts } = state.data!;

  if (!plan || !profile) {
    return (
      <div className="space-y-4">
        <h1>Comptes</h1>
        <SectionTabs items={PLAN_TABS} />
        <p className="text-body">Valide d'abord ta répartition : elle dit quels comptes ouvrir.</p>
        <Link to="/plan" className="btn-primary">
          Voir mon plan
        </Link>
      </div>
    );
  }

  const list = accountsToOpen(plan.allocation.pockets, accounts);
  const next = nextAccount(list);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="mb-3">Comptes</h1>
        <SectionTabs items={PLAN_TABS} />
        <p className="text-body">
          {next
            ? `Prochaine étape : ${next.platform.envelope === 'pea' ? 'ton PEA' : 'ton assurance-vie'} chez ${next.platform.name}.`
            : 'Tous tes comptes sont ouverts et alimentés.'}
        </p>
      </div>

      {list.length > 1 && list[0].platform.envelope === 'pea' && list[0].account.status === 'a_ouvrir' && (
        <Notice level="info">
          Commence par le PEA, même avec un petit versement : c'est la date de son premier versement qui lance le compteur des 5 ans.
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
            <li key={platform.id} className="surface group">
              <Link to={`/comptes/${platform.id}`} className="flex min-h-12 items-center gap-3 underline decoration-transparent underline-offset-4 transition-colors hover:decoration-current">
                <span className="min-w-0 flex-1 space-y-2">
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block font-semibold">{i + 1}. {ENVELOPE_LABELS[platform.envelope]}</span>
                      <span className="block text-sm text-muted">{platform.name}</span>
                    </span>
                    <StatusBadge status={account.status} />
                  </span>
                  <span
                    className="block h-1.5 rounded-full bg-line"
                    role="progressbar"
                    aria-label={`Avancement ${platform.name}`}
                    aria-valuemin={0}
                    aria-valuemax={STATUS_ORDER.length - 1}
                    aria-valuenow={STATUS_ORDER.indexOf(account.status)}
                  >
                    <span
                      className="block h-1.5 rounded-full bg-accent"
                      style={{
                        width: `${(STATUS_ORDER.indexOf(account.status) / (STATUS_ORDER.length - 1)) * 100}%`,
                      }}
                    />
                  </span>
                  <span className="block text-[15px] text-muted">
                    {account.status === 'alimente' && account.fundedOn
                      ? `Premier versement de ${formatEuros(account.firstDeposit ?? 0)} le ${formatDate(account.fundedOn)}.`
                      : account.status === 'en_attente'
                        ? `Dossier envoyé${waiting !== null ? ` il y a ${waiting} jour${waiting > 1 ? 's' : ''}` : ''}. ${guide.validationDelay}`
                        : `${done} étape${done > 1 ? 's' : ''} sur ${total}. Ensuite, ${formatEuros(pocket.monthly)} par mois.`}
                  </span>
                </span>
                <Chevron />
              </Link>
              {existing && (
                <div className="mt-4">
                  <Notice level="attention">
                    Ton profil indique que tu as déjà un PEA : on ne peut en avoir qu'un seul. Garde-le, ou demande son transfert vers{' '}
                    {platform.name} pour conserver son ancienneté, plutôt que d'en ouvrir un second.
                  </Notice>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {next && (
        <Link
          to={next.account.status === 'a_ouvrir' ? `/comptes/${next.platform.id}` : `/comptes/${next.platform.id}`}
          className="btn-primary"
        >
          {next.account.status === 'a_ouvrir'
            ? `Ouvrir ${next.platform.envelope === 'pea' ? 'mon PEA' : 'mon assurance-vie'}`
            : 'Continuer'}
        </Link>
      )}
    </div>
  );
}
