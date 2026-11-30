import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth';

export function Layout({ children }: { children: ReactNode }) {
  const { session, signOut } = useAuth();
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col px-4 pt-[env(safe-area-inset-top)]">
      <header className="flex items-center justify-between py-4">
        <div className="flex items-center gap-2">
          <img src="/icon.svg" alt="" className="h-8 w-8" />
          <span className="text-lg font-bold tracking-tight text-stone-100">Fin</span>
        </div>
        {session && (
          <button type="button" className="btn-link" onClick={() => void signOut()}>
            Se déconnecter
          </button>
        )}
      </header>
      <main className="flex-1 pb-8">{children}</main>
      <footer className="py-6 text-xs text-stone-500">
        Aide personnelle à la décision, pas un conseil en investissement réglementé. Investir en
        bourse comporte un risque de perte en capital.
      </footer>
    </div>
  );
}
