import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ErrorBox, Loading } from '../components/ui';
import { accountsToOpen, nextAccount, platformById } from '../domain/accounts';
import { formatDate, formatEuros, STEPS } from '../domain/profile';
import { monthKey, plannedDeposits } from '../domain/checkin';
import { type OrbitMonth, orbitMonths } from '../domain/orbit';
import { firstFundedOn, isReviewDue, summarizeTracking } from '../domain/tracking';
import { isWithdrawalDue, nextWithdrawalOn, withdrawalSource } from '../domain/withdrawals';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

const MONTH_LABELS = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOÛ', 'SEP', 'OCT', 'NOV', 'DÉC'];

function Orbit({ months }: { months: OrbitMonth[] }) {
  const center = 130;
  const radius = 92;
  const at = (index: number, distance: number) => {
    const angle = ((index + 1) * 30 - 90) * Math.PI / 180;
    return { x: center + distance * Math.cos(angle), y: center + distance * Math.sin(angle) };
  };

  return (
    <svg viewBox="0 0 260 260" className="home-orbit" role="img" aria-label={`Tes versements des 12 derniers mois. ${months.map(({ month, state }) => `${month.slice(0, 7)} : ${STATE_TEXT[state]}`).join(". ")}`}>
      <g fill="none" stroke="var(--p-accent)" aria-hidden="true">
        <circle cx={center} cy={center} r={radius - 7} strokeOpacity=".25" strokeWidth="2" strokeDasharray="1 4.93" />
        <circle cx={center} cy={center} r={radius} strokeOpacity=".36" />
        <circle cx={center} cy={center} r={radius - 28} strokeOpacity=".19" />
        <circle cx={center} cy={center} r={radius - 45} strokeOpacity=".13" />
        <path d="M60 130h140M130 60v140" strokeOpacity=".15" />
      </g>
      {months.map(({ month, state }, index) => {
        const point = at(index, radius);
        const label = at(index, radius + 24);
        const monthIndex = Number(month.slice(5, 7)) - 1;
        const current = index === months.length - 1;
        return (
          <g key={month}>
            <title>{`${month.slice(0, 7)} · ${STATE_TEXT[state]}`}</title>
            {current && <circle cx={point.x} cy={point.y} r="11" fill="var(--p-field)" stroke="var(--p-accent)" strokeOpacity=".75" />}
            <circle
              cx={point.x}
              cy={point.y}
              r={STATE_DOT[state].radius}
              fill={STATE_DOT[state].fill}
              stroke={STATE_DOT[state].stroke}
              strokeWidth="1.5"
            />
            <text
              x={label.x}
              y={label.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11"
              fill={current ? 'var(--p-accent)' : 'var(--p-body)'}
              fontWeight={current ? 700 : 500}
            >
              {MONTH_LABELS[monthIndex]}
            </text>
          </g>
        );
      })}
      <text x={center} y={center + 2} textAnchor="middle" fontSize="32" fontWeight="500" letterSpacing="-1.7" fill="var(--p-ink)" aria-hidden="true">12</text>
      <text x={center} y={center + 18} textAnchor="middle" fontSize="12" fill="var(--p-body)" aria-hidden="true">mois</text>
    </svg>
  );
}

const STATE_DOT: Record<OrbitMonth['state'], { radius: number; fill: string; stroke?: string }> = {
  fait: { radius: 5.5, fill: 'var(--p-accent)' },
  partiel: { radius: 5.5, fill: 'var(--p-accent-secondary)', stroke: 'var(--p-accent)' },
  saute: { radius: 4.5, fill: 'var(--p-field)', stroke: 'var(--p-muted)' },
  manque: { radius: 3.5, fill: 'var(--p-accent-secondary)' },
  avant: { radius: 2.5, fill: 'var(--p-outline)' },
  en_cours: { radius: 5.5, fill: 'var(--p-field)', stroke: 'var(--p-accent)' },
};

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

const ACTION_ICONS: Record<string, string> = {
  '/retrait': 'M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4',
  '/bilan': 'M8 5H5v15h14V5h-3M8 3h8v4H8zM9 11h6m-6 4h6',
  '/point': 'M5 5h14v15H5zM5 9h14M9 3v4m6-4v4m-6 7 2 2 4-4',
  '/suivi': 'M4 19h16M5 15l4-4 4 2 6-7',
};

function TodoList({ items }: { items: Todo[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item, index) => {
        const primary = index === 0 && item.urgent;
        return (
          <li key={item.to + item.title}>
            <Link to={item.to} className={`home-action${primary ? ' home-action-primary' : ''}`}>
              <span className={`grid size-8 place-items-center rounded-lg border border-line ${primary || item.urgent ? 'bg-accent-surface text-accent' : 'bg-subtle text-muted'}`} aria-hidden="true">
                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d={ACTION_ICONS[item.to] ?? 'M5 5h14v14H5zM9 12h6m-3-3v6'} />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{item.title}</span>
                <span className={`mt-1 block text-sm ${primary ? 'text-body' : 'text-muted'}`}>{item.detail}</span>
              </span>
              <svg viewBox="0 0 24 24" className="home-action-arrow" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4.5 12h14m-5-5 5 5-5 5" />
              </svg>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Overview({ today, months, items, children }: { today: Date; months: OrbitMonth[]; items: Todo[]; children: ReactNode }) {
  return (
    <div data-enter>
      <header className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 sm:mb-7">
        <h1>Vue d’ensemble</h1>
        <time dateTime={monthKey(today).slice(0, 7)} className="text-sm font-medium text-muted">{monthTitle(today)} {today.getFullYear()}</time>
      </header>
      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] xl:gap-6">
        <section className="home-metric" aria-labelledby="home-portfolio">
          <div className="home-metric-content">
            <div className="min-w-0">
              <h2 id="home-portfolio" className="mb-2 text-lg sm:mb-3 sm:text-xl">Portefeuille</h2>
              {children}
            </div>
            <Orbit months={months} />
          </div>
          <div className="home-legend">
            <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-accent" aria-hidden="true" />Versé</span>
            <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full border border-accent bg-accent-secondary" aria-hidden="true" />Partiel</span>
            <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full border border-muted bg-field" aria-hidden="true" />Sauté</span>
            <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full border border-accent bg-field ring-1 ring-accent ring-offset-1 ring-offset-field" aria-hidden="true" />Mois en cours</span>
          </div>
        </section>
        <section className="surface" aria-labelledby="home-actions">
          <h2 id="home-actions" className="mb-3 text-lg sm:text-xl">À faire</h2>
          <TodoList items={items} />
        </section>
      </div>
    </div>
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
      <Overview today={today} months={orbitMonths([], [], today)} items={[todo]}>
        <p className="max-w-[26ch] text-body">Ton suivi commence au premier versement.</p>
      </Overview>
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
      title: 'Noter tes versements',
      detail: `${notedNow} sur ${planned.length} versement${planned.length > 1 ? 's notés' : ' noté'}`,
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
    <Overview today={today} months={months} items={todos.slice(0, 3)}>
      {summary.accounts.length === 0 ? (
        <p className="max-w-[26ch] text-body">Ton suivi commence au premier versement.</p>
      ) : (
        <>
          <p className="text-sm text-body">{hasValue ? 'Valeur des comptes' : 'Total versé'}</p>
          <p className="figure my-1 break-words text-[clamp(1.9rem,3.8vw,3rem)] font-medium leading-tight">{formatEuros(amount)}</p>
          <p className="text-sm text-body">
            {gain !== null
              ? `${gain >= 0 ? 'dont' : 'soit'} ${formatEuros(Math.abs(gain))} ${gain >= 0 ? 'de gains' : 'de baisse'}`
              : `${formatEuros(plan.allocation.monthly)} par mois`}
          </p>
        </>
      )}
    </Overview>
  );
}
