import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useAuth } from './auth';
import { supabaseRepo, type Repo } from './repo';
import { supabase } from './supabase';

const RepoContext = createContext<Repo | null>(null);

/** Fournit l'accès aux données. `repo` permet d'injecter une implémentation de test. */
export function RepoProvider({ children, repo }: { children: ReactNode; repo?: Repo }) {
  if (repo) return <RepoContext.Provider value={repo}>{children}</RepoContext.Provider>;
  return <SupabaseRepoProvider>{children}</SupabaseRepoProvider>;
}

function SupabaseRepoProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const value = useMemo(() => (supabase && userId ? supabaseRepo(supabase, userId) : null), [userId]);
  return <RepoContext.Provider value={value}>{children}</RepoContext.Provider>;
}

export function useRepo(): Repo {
  const repo = useContext(RepoContext);
  if (!repo) throw new Error('useRepo doit être utilisé dans RepoProvider, une fois connecté');
  return repo;
}
