import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

interface AuthState {
  /** undefined tant que la session n'a pas encore été lue. */
  session: Session | null | undefined;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** Traduit les erreurs Supabase les plus courantes en messages clairs. */
export function frenchAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('signups not allowed') || m.includes('user not found')) {
    return "Cette adresse n'est pas autorisée à se connecter.";
  }
  if (m.includes('expired') || m.includes('invalid')) {
    return 'Code incorrect ou expiré. Redemande un code.';
  }
  if (m.includes('rate limit') || m.includes('security purposes')) {
    return 'Trop de demandes. Patiente une minute avant de redemander un code.';
  }
  return 'Une erreur est survenue. Réessaie dans un instant.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      session,
      async sendCode(email) {
        if (!supabase) throw new Error('Configuration manquante');
        const { error } = await supabase.auth.signInWithOtp({
          email,
          // Inscriptions fermées : seul le compte créé dans Supabase peut se connecter.
          options: { shouldCreateUser: false },
        });
        if (error) throw new Error(frenchAuthError(error.message));
      },
      async verifyCode(email, code) {
        if (!supabase) throw new Error('Configuration manquante');
        const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
        if (error) throw new Error(frenchAuthError(error.message));
      },
      async signOut() {
        await supabase?.auth.signOut();
      },
    }),
    [session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
