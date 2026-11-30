/**
 * Suivi de l'ouverture des comptes : états, ordre conseillé et prochaine action.
 * Module pur ; le contenu des guides est dans ./guides.
 */
import type { Pocket } from './allocation';
import { type Platform, type PlatformId, PLATFORMS, recommendedPlatform } from './platforms';
import type { ProfileAnswers } from './profile';

export type AccountStatus = 'a_ouvrir' | 'en_cours' | 'en_attente' | 'ouvert' | 'alimente';

export const STATUS_LABELS: Record<AccountStatus, string> = {
  a_ouvrir: 'À ouvrir',
  en_cours: 'En cours',
  en_attente: 'En attente de validation',
  ouvert: 'Ouvert',
  alimente: 'Alimenté',
};

export const STATUS_ORDER: AccountStatus[] = ['a_ouvrir', 'en_cours', 'en_attente', 'ouvert', 'alimente'];

export interface AccountRecord {
  platformId: PlatformId;
  status: AccountStatus;
  doneSteps: string[];
  submittedAt: string | null;
  openedOn: string | null;
  fundedOn: string | null;
  firstDeposit: number | null;
}

export function emptyAccount(platformId: PlatformId): AccountRecord {
  return {
    platformId,
    status: 'a_ouvrir',
    doneSteps: [],
    submittedAt: null,
    openedOn: null,
    fundedOn: null,
    firstDeposit: null,
  };
}

/**
 * Plateforme d'une poche : celle où un compte est déjà commencé pour cette enveloppe
 * (même si le montant a changé depuis), sinon la plateforme conseillée.
 */
export function platformForPocket(pocket: Pocket, accounts: AccountRecord[]): Platform {
  const started = accounts
    .filter((a) => a.status !== 'a_ouvrir')
    .map((a) => ({ a, p: PLATFORMS.find((p) => p.id === a.platformId) }))
    .filter((x): x is { a: AccountRecord; p: Platform } => !!x.p && x.p.envelope === pocket.envelope)
    .sort((x, y) => STATUS_ORDER.indexOf(y.a.status) - STATUS_ORDER.indexOf(x.a.status));
  return started[0]?.p ?? recommendedPlatform(pocket);
}

export interface AccountToOpen {
  platform: Platform;
  pocket: Pocket;
  account: AccountRecord;
}

/**
 * Comptes à ouvrir pour un plan, dans l'ordre conseillé : le PEA d'abord, car la date
 * de son premier versement lance le compteur des 5 ans.
 */
export function accountsToOpen(pockets: Pocket[], accounts: AccountRecord[]): AccountToOpen[] {
  return pockets
    .map((pocket) => {
      const platform = platformForPocket(pocket, accounts);
      const account = accounts.find((a) => a.platformId === platform.id) ?? emptyAccount(platform.id);
      return { platform, pocket, account };
    })
    .sort((a, b) => (a.platform.envelope === b.platform.envelope ? 0 : a.platform.envelope === 'pea' ? -1 : 1));
}

/** Premier compte qui n'est pas encore alimenté, ou undefined si tout est fait. */
export function nextAccount(list: AccountToOpen[]): AccountToOpen | undefined {
  return list.find((x) => x.account.status !== 'alimente');
}

/** Coche ou décoche une étape ; la première case cochée fait passer le compte « en cours ». */
export function toggleStep(account: AccountRecord, stepId: string): AccountRecord {
  const done = account.doneSteps.includes(stepId)
    ? account.doneSteps.filter((s) => s !== stepId)
    : [...account.doneSteps, stepId];
  const status = account.status === 'a_ouvrir' && done.length > 0 ? 'en_cours' : account.status;
  return { ...account, doneSteps: done, status };
}

export function markSubmitted(account: AccountRecord, now = new Date()): AccountRecord {
  return { ...account, status: 'en_attente', submittedAt: now.toISOString() };
}

export function markOpened(account: AccountRecord, openedOn: string): AccountRecord {
  return { ...account, status: 'ouvert', openedOn };
}

export function markFunded(account: AccountRecord, fundedOn: string, amount: number): AccountRecord {
  return { ...account, status: 'alimente', fundedOn, firstDeposit: amount, openedOn: account.openedOn ?? fundedOn };
}

/** Revenir à l'état précédent, en cas d'erreur de saisie. */
export function stepBack(account: AccountRecord): AccountRecord {
  switch (account.status) {
    case 'alimente':
      return { ...account, status: 'ouvert', fundedOn: null, firstDeposit: null };
    case 'ouvert':
      return { ...account, status: 'en_attente', openedOn: null };
    case 'en_attente':
      return { ...account, status: account.doneSteps.length ? 'en_cours' : 'a_ouvrir', submittedAt: null };
    default:
      return account;
  }
}

/** Jours écoulés depuis l'envoi du dossier. */
export function daysWaiting(account: AccountRecord, today = new Date()): number | null {
  if (account.status !== 'en_attente' || !account.submittedAt) return null;
  return Math.floor((today.getTime() - new Date(account.submittedAt).getTime()) / 86_400_000);
}

/**
 * Montant conseillé pour le premier versement : le minimum d'ouverture de la plateforme,
 * ou la part du montant de départ prévue pour cette poche si elle est plus grande, sinon
 * le premier mois du plan.
 */
export function firstDepositAdvice(platform: Platform, pocket: Pocket): number {
  return Math.max(platform.minInitial, pocket.initial, pocket.initial > 0 ? 0 : pocket.monthly);
}

/** Un seul PEA par personne : si le profil en déclare déjà un, on ne peut pas en ouvrir un second. */
export function hasExistingAccountFor(platform: Platform, answers: ProfileAnswers): boolean {
  return platform.envelope === 'pea' ? answers.existing.pea.has : false;
}

export function platformById(id: string): Platform | undefined {
  return PLATFORMS.find((p) => p.id === id);
}
