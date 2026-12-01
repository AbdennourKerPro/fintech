import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function Chevron() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-muted" aria-hidden>
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Ligne cliquable d'une liste : titre, détail, pastille pleine si c'est à faire maintenant. */
export function LinkRow({ to, title, detail, urgent }: { to: string; title: string; detail?: ReactNode; urgent?: boolean }) {
  return (
    <Link to={to} className="row">
      <span className="flex min-w-0 items-center gap-3 break-words">
        {urgent !== undefined && (
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${urgent ? 'bg-accent' : 'ring-1 ring-inset ring-outline'}`}
            aria-hidden
          />
        )}
        <span className="min-w-0">
          <span className="block font-bold text-ink">{title}</span>
          {detail && <span className="block text-[15px] text-muted">{detail}</span>}
        </span>
      </span>
      <Chevron />
    </Link>
  );
}

/** Ligne d'information : libellé à gauche, valeur à droite. */
export function InfoRow({ label, value, sub }: { label: ReactNode; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="row items-start">
      <span className="min-w-0 break-words">
        <span className="block font-bold text-ink">{label}</span>
        {sub && <span className="block text-[15px] text-muted">{sub}</span>}
      </span>
      <span className="min-w-0 max-w-[55%] break-words text-right tabular-nums">{value}</span>
    </div>
  );
}

/** Retour vers la page parente, en haut des écrans secondaires. */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="btn-link -ml-1 mb-2 gap-1">
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </Link>
  );
}
