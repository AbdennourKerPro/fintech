import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth';
import { TabBar } from './AppShell';

export function Layout({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col px-5 pt-[calc(env(safe-area-inset-top)+1.25rem)]">
      <main className={`flex-1 ${session ? 'pb-[calc(6rem+env(safe-area-inset-bottom))]' : 'pb-8'}`}>{children}</main>
      {session && <TabBar />}
    </div>
  );
}
