import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

type Tab = { to: string; label: string; match: string[]; icon: ReactNode };

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const TABS: Tab[] = [
  {
    to: '/',
    label: 'Accueil',
    match: ['/'],
    // Une orbite et sa planète.
    icon: (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
        <ellipse cx="12" cy="12" rx="9" ry="9" {...stroke} />
        <circle cx="12" cy="3" r="2.2" fill="currentColor" />
      </svg>
    ),
  },
  {
    to: '/point',
    label: 'Ce mois',
    match: ['/point', '/retrait', '/bilan'],
    icon: (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
        <rect x="3.5" y="5" width="17" height="15" rx="3" {...stroke} />
        <path d="M3.5 10h17M8 3v4M16 3v4" {...stroke} />
        <circle cx="12" cy="15" r="1.8" fill="currentColor" />
      </svg>
    ),
  },
  {
    to: '/suivi',
    label: 'Suivi',
    match: ['/suivi'],
    icon: (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
        <path d="M4 18l5-6 4 3 7-9" {...stroke} />
        <path d="M4 21h16" {...stroke} />
      </svg>
    ),
  },
  {
    to: '/plan',
    label: 'Plan',
    match: ['/plan', '/comptes', '/profil'],
    icon: (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
        <circle cx="12" cy="12" r="8.5" {...stroke} />
        <path d="M12 3.5V12l6 6" {...stroke} />
      </svg>
    ),
  },
];

function isActive(tab: Tab, path: string): boolean {
  return tab.match.some((m) => (m === '/' ? path === '/' : path === m || path.startsWith(`${m}/`)));
}

/** Barre d'onglets fixée en bas, au-dessus de la zone du geste d'accueil de l'iPhone. */
export function TabBar() {
  const { pathname } = useLocation();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-800 bg-stone-950/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
    >
      <ul className="mx-auto flex max-w-xl">
        {TABS.map((tab) => {
          const active = isActive(tab, pathname);
          return (
            <li key={tab.to} className="flex-1">
              <NavLink
                to={tab.to}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center gap-0.5 pb-1.5 pt-2.5 text-[11px] font-bold transition-colors ${
                  active ? 'text-stone-50' : 'text-stone-500'
                }`}
              >
                {active && <span className="absolute top-0 h-[3px] w-8 rounded-b-full bg-galaxy-lavender" aria-hidden />}
                {tab.icon}
                {tab.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Sous-onglets en haut d'une section (Plan : répartition, comptes, profil). */
export function SectionTabs({ items }: { items: { to: string; label: string; match?: string[] }[] }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Sous-sections" className="mb-4 flex gap-6 overflow-x-auto border-b border-stone-800">
      {items.map((it) => {
        const active = (it.match ?? [it.to]).some((m) => pathname === m || pathname.startsWith(`${m}/`));
        return (
          <NavLink
            key={it.to}
            to={it.to}
            aria-current={active ? 'page' : undefined}
            className={`-mb-px shrink-0 border-b-2 pb-2.5 font-display text-[15px] transition-colors ${
              active ? 'border-galaxy-lavender text-stone-50' : 'border-transparent text-stone-500'
            }`}
          >
            {it.label}
          </NavLink>
        );
      })}
    </nav>
  );
}

export const PLAN_TABS = [
  { to: '/plan', label: 'Répartition' },
  { to: '/comptes', label: 'Comptes' },
  { to: '/profil', label: 'Profil' },
];

/** Segments internes à une page (Suivi : chiffres, comptes, historique). */
export function Segments<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="mb-5 grid grid-flow-col gap-1 rounded-full bg-stone-900 p-1 ring-1 ring-inset ring-stone-800"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={`rounded-full px-3 py-1.5 text-[15px] font-bold transition-colors ${
            o.value === value ? 'bg-stone-100 text-galaxy-base' : 'text-stone-400'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Étapes d'un parcours (bilan, retrait) : une étape à l'écran à la fois,
 * des points reliés comme sur l'orbite, l'étape en cours nommée en dessous.
 */
export function StepNav({
  steps,
  current,
  onChange,
  label,
  reachable = steps.length,
}: {
  steps: string[];
  current: number;
  onChange: (i: number) => void;
  label: string;
  reachable?: number;
}) {
  return (
    <div className="mb-5">
      <div role="tablist" aria-label={label} className="relative flex items-center justify-between">
        <span className="absolute inset-x-3 top-1/2 h-px -translate-y-1/2 bg-stone-700" aria-hidden />
        {steps.map((s, i) => {
          const active = i === current;
          const done = i < current;
          return (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`${i + 1}. ${s}`}
              disabled={i >= reachable}
              onClick={() => onChange(i)}
              className={`relative grid h-8 w-8 place-items-center rounded-full font-display text-[13px] font-bold transition-colors disabled:opacity-40 ${
                active
                  ? 'bg-galaxy-silver text-galaxy-base'
                  : done
                    ? 'bg-galaxy-lavender text-galaxy-base'
                    : 'bg-stone-950 text-stone-400 ring-1 ring-inset ring-stone-600'
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 font-display text-[15px] text-stone-300">{steps[current]}</p>
    </div>
  );
}

/** Boutons bas de parcours : revenir, continuer. */
export function StepFooter({ onBack, onNext, nextLabel = 'Suivant' }: { onBack?: () => void; onNext?: () => void; nextLabel?: string }) {
  return (
    <div className="mt-6 flex gap-3">
      {onBack && (
        <button type="button" className="btn-secondary flex-1" onClick={onBack}>
          Précédent
        </button>
      )}
      {onNext && (
        <button type="button" className="btn-primary flex-1" onClick={onNext}>
          {nextLabel}
        </button>
      )}
    </div>
  );
}
