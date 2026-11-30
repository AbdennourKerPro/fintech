import type { SupabaseClient } from '@supabase/supabase-js';
import type { Allocation } from '../domain/allocation';
import { normalizeAnswers, type ProfileAnswers } from '../domain/profile';

export type ProfileStatus = 'draft' | 'validated';

export interface ProfileRecord {
  answers: ProfileAnswers;
  currentStep: number;
  status: ProfileStatus;
  validatedAt: string | null;
  updatedAt: string;
}

export interface PlanRecord {
  id: string;
  allocation: Allocation;
  profileVersionId: string | null;
  createdAt: string;
}

/** Accès aux données de l'utilisateur connecté. */
export interface Repo {
  getProfile(): Promise<ProfileRecord | null>;
  saveDraft(answers: ProfileAnswers, currentStep: number): Promise<void>;
  /** Valide le profil et en garde une copie dans l'historique. Retourne l'id de la version. */
  validateProfile(answers: ProfileAnswers, reason?: string): Promise<string>;
  getLatestPlan(): Promise<PlanRecord | null>;
  savePlan(allocation: Allocation, profileVersionId: string | null): Promise<PlanRecord>;
  getLatestProfileVersionId(): Promise<string | null>;
}

function fail(action: string, error: { message: string } | null): never {
  throw new Error(`Impossible de ${action}. ${error?.message ?? ''}`.trim());
}

export function supabaseRepo(client: SupabaseClient, userId: string): Repo {
  return {
    async getProfile() {
      const { data, error } = await client
        .from('profiles')
        .select('answers, current_step, status, validated_at, updated_at')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) fail('lire ton profil', error);
      if (!data) return null;
      return {
        answers: normalizeAnswers(data.answers),
        currentStep: data.current_step,
        status: data.status,
        validatedAt: data.validated_at,
        updatedAt: data.updated_at,
      };
    },

    async saveDraft(answers, currentStep) {
      const { error } = await client
        .from('profiles')
        .upsert(
          // Toute modification repasse le profil en brouillon jusqu'à sa nouvelle validation.
          { user_id: userId, answers, current_step: currentStep, status: 'draft' },
          { onConflict: 'user_id' },
        );
      if (error) fail('enregistrer ta réponse', error);
    },

    async validateProfile(answers, reason) {
      const { data, error } = await client
        .from('profile_versions')
        .insert({ user_id: userId, answers, reason: reason ?? null })
        .select('id')
        .single();
      if (error || !data) fail('enregistrer la version du profil', error);
      const { error: e2 } = await client.from('profiles').upsert(
        {
          user_id: userId,
          answers,
          current_step: 0,
          status: 'validated',
          validated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );
      if (e2) fail('valider ton profil', e2);
      return data.id as string;
    },

    async getLatestProfileVersionId() {
      const { data, error } = await client
        .from('profile_versions')
        .select('id')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) fail("lire l'historique du profil", error);
      return (data?.id as string | undefined) ?? null;
    },

    async getLatestPlan() {
      const { data, error } = await client
        .from('plans')
        .select('id, allocation, profile_version_id, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) fail('lire ton plan', error);
      if (!data) return null;
      return {
        id: data.id,
        allocation: data.allocation as Allocation,
        profileVersionId: data.profile_version_id,
        createdAt: data.created_at,
      };
    },

    async savePlan(allocation, profileVersionId) {
      const { data, error } = await client
        .from('plans')
        .insert({ user_id: userId, allocation, profile_version_id: profileVersionId })
        .select('id, created_at')
        .single();
      if (error || !data) fail('enregistrer ton plan', error);
      return { id: data.id, allocation, profileVersionId, createdAt: data.created_at };
    },
  };
}

/** Implémentation en mémoire, pour les tests. */
export function memoryRepo(initial: { profile?: ProfileRecord | null; plan?: PlanRecord | null } = {}): Repo & {
  state: { profile: ProfileRecord | null; plans: PlanRecord[]; versions: { id: string; answers: ProfileAnswers }[] };
} {
  const state = {
    profile: initial.profile ?? null,
    plans: initial.plan ? [initial.plan] : ([] as PlanRecord[]),
    versions: [] as { id: string; answers: ProfileAnswers }[],
  };
  let seq = 0;
  const now = () => new Date().toISOString();
  return {
    state,
    async getProfile() {
      return state.profile && structuredClone(state.profile);
    },
    async saveDraft(answers, currentStep) {
      state.profile = {
        answers: structuredClone(answers),
        currentStep,
        status: 'draft',
        validatedAt: state.profile?.validatedAt ?? null,
        updatedAt: now(),
      };
    },
    async validateProfile(answers) {
      const id = `v${++seq}`;
      state.versions.push({ id, answers: structuredClone(answers) });
      state.profile = { answers: structuredClone(answers), currentStep: 0, status: 'validated', validatedAt: now(), updatedAt: now() };
      return id;
    },
    async getLatestProfileVersionId() {
      return state.versions.at(-1)?.id ?? null;
    },
    async getLatestPlan() {
      return state.plans.at(-1) ?? null;
    },
    async savePlan(allocation, profileVersionId) {
      const plan = { id: `p${++seq}`, allocation, profileVersionId, createdAt: now() };
      state.plans.push(plan);
      return plan;
    },
  };
}
