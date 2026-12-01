import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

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
    icon: (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
        <path d="M3.5 10 12 3.5l8.5 6.5v9a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19zM9 20.5v-6h6v6" {...stroke} />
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

export function Brand() {
  return (
    <span className="brand-lockup">
      <img src="/icon.svg" width="32" height="32" alt="" className="brand-mark" />
      Fin
    </span>
  );
}

export function TabBar() {
  const { pathname } = useLocation();

  return (
    <nav aria-label="Navigation principale" className="md:px-4">
      <ul className="mx-auto grid max-w-xl grid-cols-4 gap-1 px-2 py-2 md:grid-cols-1 md:px-0">
        {TABS.map((tab) => (
          <li key={tab.to} className="min-w-0">
            <Link to={tab.to} aria-current={isActive(tab, pathname) ? 'page' : undefined} className="nav-link">
              {tab.icon}
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Sous-onglets en haut d'une section (Plan : répartition, comptes, profil). */
export function SectionTabs({ items }: { items: { to: string; label: string; match?: string[] }[] }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Sous-sections" className="mb-6 flex flex-wrap gap-x-6 border-b border-line sm:gap-x-8">
      {items.map((it) => {
        const active = (it.match ?? [it.to]).some((m) => pathname === m || pathname.startsWith(`${m}/`));
        return (
          <Link
            key={it.to}
            to={it.to}
            aria-current={active ? 'page' : undefined}
            className="section-tab"
          >
            {it.label}
          </Link>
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

/** Segments internes à une page. */
export function Segments<T extends string>({
  value,
  onChange,
  options,
  label,
  children,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
  children: ReactNode;
}) {
  const id = useId();
  const panelId = `${id}-panel`;
  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next;
    switch (event.key) {
      case 'ArrowRight':
        next = (index + 1) % options.length;
        break;
      case 'ArrowLeft':
        next = (index - 1 + options.length) % options.length;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = options.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const option = options[next];
    document.getElementById(`${id}-${option.value}`)?.focus();
    onChange(option.value);
  }

  return (
    <>
      <div
        role="tablist"
        aria-label={label}
        className="segment-list"
      >
        {options.map((o, index) => (
          <button
            key={o.value}
            id={`${id}-${o.value}`}
            type="button"
            role="tab"
            aria-selected={o.value === value}
            aria-controls={panelId}
            tabIndex={o.value === value ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(event) => moveFocus(event, index)}
            className="segment"
          >
            {o.label}
          </button>
        ))}
      </div>
      <div id={panelId} role="tabpanel" aria-labelledby={`${id}-${value}`} tabIndex={0}>
        {children}
      </div>
    </>
  );
}

/**
 * Étapes d'un parcours (bilan, retrait) : une étape à l'écran à la fois,
 * les étapes accessibles restent visibles pendant le parcours.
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
    <div className="mb-6 space-y-3 rounded-[var(--radius-panel)] border border-line bg-white p-2 min-[360px]:p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold text-ink">{steps[current]}</p>
        <span className="text-sm tabular-nums text-muted">Étape {current + 1} sur {steps.length}</span>
      </div>
      <div role="group" aria-label={label} className="relative flex items-center justify-between">
        <span className="absolute inset-x-3 top-1/2 h-px -translate-y-1/2 bg-outline" aria-hidden />
        {steps.map((s, i) => {
          const active = i === current;
          const done = i < current;
          return (
            <button
              key={s}
              type="button"
              aria-current={active ? 'step' : undefined}
              aria-label={`${i + 1}. ${s}`}
              disabled={i >= reachable}
              onClick={() => onChange(i)}
              className="group relative grid min-h-11 min-w-11 place-items-center rounded-full disabled:opacity-40"
            >
              <span className={`grid h-8 w-8 place-items-center rounded-full font-display text-[13px] font-bold transition-colors ${
                active
                  ? 'bg-accent text-white'
                  : done
                    ? 'bg-accent-surface text-accent'
                    : 'bg-white text-muted ring-1 ring-inset ring-outline group-hover:text-ink'
              }`}>
                {i + 1}
              </span>
            </button>
          );
        })}
      </div>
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
