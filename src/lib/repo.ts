import type { SupabaseClient } from '@supabase/supabase-js';
import type { AccountRecord } from '../domain/accounts';
import type { Allocation } from '../domain/allocation';
import { type CheckinRecord, DEFAULT_SETTINGS, type Settings } from '../domain/checkin';
import { normalizeAnswers, type ProfileAnswers } from '../domain/profile';
import type { ReviewRecord } from '../domain/tracking';
import type { WithdrawalRecord } from '../domain/withdrawals';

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
  /** Plans validés, du plus récent au plus ancien. */
  listPlans(): Promise<PlanRecord[]>;
  savePlan(allocation: Allocation, profileVersionId: string | null): Promise<PlanRecord>;
  getLatestProfileVersionId(): Promise<string | null>;
  listAccounts(): Promise<AccountRecord[]>;
  saveAccount(account: AccountRecord): Promise<void>;
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;
  listCheckins(month: string): Promise<CheckinRecord[]>;
  saveCheckin(checkin: CheckinRecord): Promise<void>;
  /** Tous les points du mois, du plus ancien au plus récent. */
  listAllCheckins(): Promise<CheckinRecord[]>;
  /** Bilans, du plus récent au plus ancien. */
  listReviews(): Promise<ReviewRecord[]>;
  saveReview(review: ReviewRecord): Promise<void>;
  /** Retraits, du plus ancien au plus récent. */
  listWithdrawals(): Promise<WithdrawalRecord[]>;
  saveWithdrawal(withdrawal: WithdrawalRecord): Promise<void>;
}

function toCheckin(r: Record<string, any>): CheckinRecord {
  return {
    month: r.month,
    platformId: r.platform_id,
    planned: Number(r.planned),
    status: r.status,
    deposited: Number(r.deposited),
    reportedValue: r.reported_value === null ? null : Number(r.reported_value),
  };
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

    async listPlans() {
      const { data, error } = await client
        .from('plans')
        .select('id, allocation, profile_version_id, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) fail("lire l'historique de ton plan", error);
      return (data ?? []).map((d) => ({
        id: d.id,
        allocation: d.allocation as Allocation,
        profileVersionId: d.profile_version_id,
        createdAt: d.created_at,
      }));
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

    async listAccounts() {
      const { data, error } = await client
        .from('accounts')
        .select('platform_id, status, done_steps, submitted_at, opened_on, funded_on, first_deposit')
        .eq('user_id', userId);
      if (error) fail('lire tes comptes', error);
      return (data ?? []).map((r) => ({
        platformId: r.platform_id,
        status: r.status,
        doneSteps: r.done_steps ?? [],
        submittedAt: r.submitted_at,
        openedOn: r.opened_on,
        fundedOn: r.funded_on,
        firstDeposit: r.first_deposit === null ? null : Number(r.first_deposit),
      }));
    },

    async saveAccount(a) {
      const { error } = await client.from('accounts').upsert(
        {
          user_id: userId,
          platform_id: a.platformId,
          status: a.status,
          done_steps: a.doneSteps,
          submitted_at: a.submittedAt,
          opened_on: a.openedOn,
          funded_on: a.fundedOn,
          first_deposit: a.firstDeposit,
        },
        { onConflict: 'user_id,platform_id' },
      );
      if (error) fail('enregistrer ton compte', error);
    },

    async getSettings() {
      const { data, error } = await client
        .from('settings')
        .select('reminder_day, email_enabled')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) fail('lire tes réglages', error);
      if (data) return { reminderDay: data.reminder_day, emailEnabled: data.email_enabled };
      // Pas encore de réglages : on enregistre ceux par défaut, sinon aucun rappel ne partirait.
      const { error: e2 } = await client
        .from('settings')
        .upsert(
          { user_id: userId, reminder_day: DEFAULT_SETTINGS.reminderDay, email_enabled: DEFAULT_SETTINGS.emailEnabled },
          { onConflict: 'user_id' },
        );
      if (e2) fail('enregistrer tes réglages', e2);
      return { ...DEFAULT_SETTINGS };
    },

    async saveSettings(st) {
      const { error } = await client
        .from('settings')
        .upsert({ user_id: userId, reminder_day: st.reminderDay, email_enabled: st.emailEnabled }, { onConflict: 'user_id' });
      if (error) fail('enregistrer tes réglages', error);
    },

    async listCheckins(month) {
      const { data, error } = await client
        .from('checkins')
        .select('month, platform_id, planned, status, deposited, reported_value')
        .eq('user_id', userId)
        .eq('month', month);
      if (error) fail('lire ton point du mois', error);
      return (data ?? []).map(toCheckin);
    },

    async listAllCheckins() {
      const { data, error } = await client
        .from('checkins')
        .select('month, platform_id, planned, status, deposited, reported_value')
        .eq('user_id', userId)
        .order('month', { ascending: true });
      if (error) fail('lire tes points du mois', error);
      return (data ?? []).map(toCheckin);
    },

    async listReviews() {
      const { data, error } = await client
        .from('reviews')
        .select('id, done_on, situation_changed, note, snapshot')
        .eq('user_id', userId)
        .order('done_on', { ascending: false });
      if (error) fail('lire tes bilans', error);
      return (data ?? []).map((r) => ({
        id: r.id,
        doneOn: r.done_on,
        situationChanged: r.situation_changed,
        note: r.note,
        snapshot: r.snapshot,
      }));
    },

    async saveReview(r) {
      const { error } = await client.from('reviews').insert({
        user_id: userId,
        done_on: r.doneOn,
        situation_changed: r.situationChanged,
        note: r.note,
        snapshot: r.snapshot,
      });
      if (error) fail('enregistrer ton bilan', error);
    },

    async listWithdrawals() {
      const { data, error } = await client
        .from('withdrawals')
        .select('id, platform_id, done_on, amount, value_before, gain_part')
        .eq('user_id', userId)
        .order('done_on', { ascending: true });
      if (error) fail('lire tes retraits', error);
      return (data ?? []).map((r) => ({
        id: r.id,
        platformId: r.platform_id,
        doneOn: r.done_on,
        amount: Number(r.amount),
        valueBefore: Number(r.value_before),
        gainPart: Number(r.gain_part),
      }));
    },

    async saveWithdrawal(w) {
      const { error } = await client.from('withdrawals').insert({
        user_id: userId,
        platform_id: w.platformId,
        done_on: w.doneOn,
        amount: w.amount,
        value_before: w.valueBefore,
        gain_part: w.gainPart,
      });
      if (error) fail('enregistrer ton retrait', error);
    },

    async saveCheckin(c) {
      const { error } = await client.from('checkins').upsert(
        {
          user_id: userId,
          month: c.month,
          platform_id: c.platformId,
          planned: c.planned,
          status: c.status,
          deposited: c.deposited,
          reported_value: c.reportedValue,
        },
        { onConflict: 'user_id,month,platform_id' },
      );
      if (error) fail('enregistrer ton point du mois', error);
    },
  };
}

/** Implémentation en mémoire, pour les tests. */
export function memoryRepo(
  initial: {
    profile?: ProfileRecord | null;
    plan?: PlanRecord | null;
    accounts?: AccountRecord[];
    checkins?: CheckinRecord[];
    reviews?: ReviewRecord[];
    withdrawals?: WithdrawalRecord[];
  } = {},
): Repo & {
  state: {
    profile: ProfileRecord | null;
    plans: PlanRecord[];
    versions: { id: string; answers: ProfileAnswers }[];
    accounts: AccountRecord[];
    settings: Settings;
    checkins: CheckinRecord[];
    reviews: ReviewRecord[];
    withdrawals: WithdrawalRecord[];
  };
} {
  const state = {
    profile: initial.profile ?? null,
    plans: initial.plan ? [initial.plan] : ([] as PlanRecord[]),
    versions: [] as { id: string; answers: ProfileAnswers }[],
    accounts: structuredClone(initial.accounts ?? []),
    settings: { ...DEFAULT_SETTINGS },
    checkins: structuredClone(initial.checkins ?? []),
    reviews: structuredClone(initial.reviews ?? []),
    withdrawals: structuredClone(initial.withdrawals ?? []),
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
    async listPlans() {
      return [...state.plans].reverse();
    },
    async savePlan(allocation, profileVersionId) {
      const plan = { id: `p${++seq}`, allocation, profileVersionId, createdAt: now() };
      state.plans.push(plan);
      return plan;
    },
    async listAccounts() {
      return structuredClone(state.accounts);
    },
    async saveAccount(account) {
      state.accounts = [...state.accounts.filter((a) => a.platformId !== account.platformId), structuredClone(account)];
    },
    async getSettings() {
      return { ...state.settings };
    },
    async saveSettings(st) {
      state.settings = { ...st };
    },
    async listCheckins(month) {
      return structuredClone(state.checkins.filter((c) => c.month === month));
    },
    async saveCheckin(c) {
      state.checkins = [
        ...state.checkins.filter((x) => !(x.month === c.month && x.platformId === c.platformId)),
        structuredClone(c),
      ];
    },
    async listAllCheckins() {
      return structuredClone([...state.checkins].sort((a, b) => a.month.localeCompare(b.month)));
    },
    async listReviews() {
      return structuredClone([...state.reviews].sort((a, b) => b.doneOn.localeCompare(a.doneOn)));
    },
    async saveReview(r) {
      state.reviews.push({ ...structuredClone(r), id: `r${++seq}` });
    },
    async listWithdrawals() {
      return structuredClone([...state.withdrawals].sort((a, b) => a.doneOn.localeCompare(b.doneOn)));
    },
    async saveWithdrawal(w) {
      state.withdrawals.push({ ...structuredClone(w), id: `w${++seq}` });
    },
  };
}
