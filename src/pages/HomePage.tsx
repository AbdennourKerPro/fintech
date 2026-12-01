import { LinkRow } from '../components/Rows';
import { ErrorBox, Loading } from '../components/ui';
import { accountsToOpen, nextAccount, platformById } from '../domain/accounts';
import { formatDate, formatEuros, STEPS } from '../domain/profile';
import { monthKey, plannedDeposits } from '../domain/checkin';
import { type OrbitMonth, orbitMonths } from '../domain/orbit';
import { firstFundedOn, isReviewDue, summarizeTracking } from '../domain/tracking';
import { isWithdrawalDue, nextWithdrawalOn, withdrawalSource } from '../domain/withdrawals';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

const LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/**
 * L'orbite : les 12 derniers mois en cercle, le mois en cours en haut,
 * le temps tournant dans le sens des aiguilles d'une montre.
 */
function Orbit({ months, children }: { months: OrbitMonth[]; children: React.ReactNode }) {
  const c = 160;
  const r = 128;
  const at = (i: number, radius: number) => {
    // i = 11 : mois en cours, en haut. Les plus anciens suivent dans le sens horaire.
    const angle = ((-90 + ((i + 1) % 12) * 30) * Math.PI) / 180;
    return { x: c + radius * Math.cos(angle), y: c + radius * Math.sin(angle) };
  };
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[min(82vw,320px)]">
      <svg viewBox="0 0 320 320" className="absolute inset-0 h-full w-full" role="img" aria-label="Tes versements des 12 derniers mois">
        <circle cx={c} cy={c} r={r} fill="none" stroke="#a490c2" strokeOpacity="0.22" strokeWidth="1.5" />
        <circle cx={c} cy={c} r={r - 22} fill="none" stroke="#a490c2" strokeOpacity="0.08" strokeWidth="1" strokeDasharray="2 6" />
        {months.map((m, i) => {
          const p = at(i, r);
          const l = at(i, r + 20);
          const monthIndex = Number(m.month.slice(5, 7)) - 1;
          const current = i === 11;
          return (
            <g key={m.month}>
              <title>{`${m.month.slice(0, 7)} : ${STATE_TEXT[m.state]}`}</title>
              {m.state === 'fait' && <circle cx={p.x} cy={p.y} r="7" fill="#a490c2" />}
              {m.state === 'partiel' && (
                <>
                  <circle cx={p.x} cy={p.y} r="6.5" fill="#4a4e8f" stroke="#a490c2" strokeWidth="1.5" />
                </>
              )}
              {m.state === 'saute' && <circle cx={p.x} cy={p.y} r="5.5" fill="#1c1329" stroke="#a490c2" strokeWidth="1.5" />}
              {m.state === 'manque' && <circle cx={p.x} cy={p.y} r="3" fill="#7a6a99" />}
              {m.state === 'avant' && <circle cx={p.x} cy={p.y} r="2" fill="#4f4270" />}
              {m.state === 'en_cours' && (
                <>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="14"
                    fill="#e6e6fa"
                    opacity="0.18"
                    className="origin-center animate-ping [animation-duration:2.4s] [transform-box:fill-box]"
                  />
                  <circle cx={p.x} cy={p.y} r="8" fill="#1c1329" stroke="#e6e6fa" strokeWidth="2" />
                </>
              )}
              <text
                x={l.x}
                y={l.y}
                textAnchor="middle"
                dominantBaseline="central"
                className="font-display"
                fontSize="11"
                fill={current ? '#e6e6fa' : '#7a6a99'}
                fontWeight={current ? 700 : 400}
              >
                {LETTERS[monthIndex]}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-[22%] flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

const STATE_TEXT: Record<OrbitMonth['state'], string> = {
  fait: 'versé',
  partiel: 'versé en partie',
  saute: 'mois sauté',
  manque: 'pas noté',
  avant: 'avant tes comptes',
  en_cours: 'à noter',
};

interface Todo {
  to: string;
  title: string;
  detail: string;
  urgent?: boolean;
}

function TodoList({ items }: { items: Todo[] }) {
  return (
    <ul className="border-t border-stone-800">
      {items.map((t) => (
        <li key={t.to + t.title}>
          <LinkRow to={t.to} title={t.title} detail={t.detail} urgent={!!t.urgent} />
        </li>
      ))}
    </ul>
  );
}

function monthTitle(today: Date) {
  const name = new Intl.DateTimeFormat('fr-FR', { month: 'long' }).format(today);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function HomePage() {
  const repo = useRepo();
  const today = new Date();
  const state = useAsync(
    async () => ({
      profile: await repo.getProfile(),
      plan: await repo.getLatestPlan(),
      accounts: await repo.listAccounts(),
      checkins: await repo.listAllCheckins(),
      reviews: await repo.listReviews(),
      withdrawals: await repo.listWithdrawals(),
    }),
    [repo],
  );
  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { profile, plan, accounts, checkins, reviews, withdrawals } = state.data!;

  const header = (
    <header className="mb-2 flex items-baseline justify-between">
      <h1>{monthTitle(today)}</h1>
      <span className="font-display text-sm text-stone-500">{today.getFullYear()}</span>
    </header>
  );

  // Avant le plan : l'orbite est vide, une seule chose à faire.
  if (!profile || profile.status === 'draft' || !plan) {
    const step = profile ? Math.max(1, Math.min(profile.currentStep, STEPS.length - 2)) : 0;
    const todo: Todo = !profile
      ? {
          to: '/profil/questionnaire',
          title: 'Faire ton profil',
          detail: 'Une dizaine de questions, environ 10 minutes',
          urgent: true,
        }
      : profile.status === 'draft'
        ? {
            to: '/profil/questionnaire',
            title: 'Reprendre ton profil',
            detail: `Arrêté à l’étape ${step} sur ${STEPS.length - 2}`,
            urgent: true,
          }
        : {
            to: '/plan',
            title: 'Valider ta répartition',
            detail: 'Ta recommandation est prête',
            urgent: true,
          };
    return (
      <div>
        {header}
        <Orbit months={orbitMonths([], [], today)}>
          <p className="font-display text-lg leading-snug text-stone-50">Ton orbite démarre au premier versement</p>
        </Orbit>
        <TodoList items={[todo]} />
      </div>
    );
  }

  const months = orbitMonths(accounts, checkins, today);
  const summary = summarizeTracking(accounts, checkins, today, withdrawals);
  const thisMonth = monthKey(today);
  const planned = plannedDeposits(plan.allocation.pockets, accounts);
  const notedNow = planned.filter((p) => checkins.some((c) => c.month === thisMonth && c.platformId === p.platform.id)).length;

  const todos: Todo[] = [];
  const source = withdrawalSource(accounts, (id) => platformById(id)?.envelope);
  const nextOut = source?.fundedOn
    ? nextWithdrawalOn(
        profile.answers,
        source.fundedOn,
        withdrawals.filter((w) => w.platformId === source.platformId).at(-1)?.doneOn ?? null,
      )
    : null;
  if (isWithdrawalDue(nextOut, today))
    todos.push({
      to: '/retrait',
      title: 'Faire ton retrait',
      detail: 'Les gains et l’impôt sont calculés pour toi',
      urgent: true,
    });
  if (isReviewDue(firstFundedOn(accounts), reviews[0]?.doneOn ?? null, today))
    todos.push({
      to: '/bilan',
      title: 'Faire ton bilan',
      detail: '10 minutes pour vérifier que le plan te va',
      urgent: true,
    });
  if (planned.length > 0 && notedNow < planned.length)
    todos.push({
      to: '/point',
      title: 'Noter tes versements du mois',
      detail: `${notedNow} sur ${planned.length} noté${notedNow > 1 ? 's' : ''}`,
      urgent: today.getDate() >= 5,
    });
  const next = nextAccount(accountsToOpen(plan.allocation.pockets, accounts));
  if (next)
    todos.push({
      to: next.account.status === 'a_ouvrir' ? '/comptes' : `/comptes/${next.platform.id}`,
      title:
        next.account.status === 'a_ouvrir'
          ? `Ouvrir ${next.platform.envelope === 'pea' ? 'ton PEA' : 'ton assurance-vie'}`
          : `Continuer chez ${next.platform.name}`,
      detail: `${next.platform.name}, guide pas à pas`,
      urgent: true,
    });
  if (nextOut && !isWithdrawalDue(nextOut, today))
    todos.push({
      to: '/retrait',
      title: 'Prochain retrait',
      detail: `Prévu le ${formatDate(nextOut)}`,
    });
  if (todos.length === 0)
    todos.push({
      to: '/suivi',
      title: 'Rien à faire ce mois-ci',
      detail: 'Ton plan avance tout seul',
    });

  const hasValue = summary.value !== null && summary.missingValue.length === 0;
  const amount = hasValue ? summary.value! : summary.deposited;
  const gain = hasValue ? summary.value! + summary.withdrawn - summary.deposited : null;

  return (
    <div>
      {header}
      <Orbit months={months}>
        {summary.accounts.length === 0 ? (
          <p className="font-display text-lg leading-snug text-stone-50">Ton orbite démarre au premier versement</p>
        ) : (
          <>
            <span className="text-[15px] text-stone-400">{hasValue ? 'Tes comptes valent' : 'Tu as versé'}</span>
            <span className="figure text-[clamp(1.9rem,10vw,2.6rem)] font-semibold leading-none">{formatEuros(amount)}</span>
            <span className="mt-1.5 text-[15px] text-stone-400">
              {gain !== null
                ? `${gain >= 0 ? 'dont' : 'soit'} ${formatEuros(Math.abs(gain))} ${gain >= 0 ? 'de gains' : 'de baisse'}`
                : `${formatEuros(plan.allocation.monthly)} par mois`}
            </span>
          </>
        )}
      </Orbit>
      <TodoList items={todos.slice(0, 3)} />
    </div>
  );
}
