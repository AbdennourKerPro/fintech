/**
 * Point du mois : ce qui devait être versé, ce qui l'a été, et le rappel par e-mail.
 * Module pur.
 */
import type { AccountRecord } from './accounts';
import type { Pocket } from './allocation';
import { platformForPocket } from './accounts';
import type { Platform, PlatformId } from './platforms';

export type CheckinStatus = 'fait' | 'probleme' | 'saute';

export const CHECKIN_LABELS: Record<CheckinStatus, string> = {
  fait: 'Bien passé',
  probleme: 'Problème',
  saute: 'Mois sauté',
};

export interface CheckinRecord {
  /** Premier jour du mois (AAAA-MM-01). */
  month: string;
  platformId: PlatformId;
  planned: number;
  status: CheckinStatus;
  /** Montant réellement déposé ce mois-ci, versement exceptionnel compris. */
  deposited: number;
  /** Valeur affichée par la plateforme, si saisie. */
  reportedValue: number | null;
}

export interface Settings {
  reminderDay: number;
  emailEnabled: boolean;
}

export const DEFAULT_SETTINGS: Settings = { reminderDay: 5, emailEnabled: true };

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Premier jour du mois, en heure locale. */
export function monthKey(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-01`;
}

export function previousMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return m === 1 ? `${y - 1}-12-01` : `${y}-${pad(m - 1)}-01`;
}

export function formatMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
}

export interface PlannedDeposit {
  platform: Platform;
  pocket: Pocket;
  planned: number;
}

/** Versements prévus ce mois-ci : seulement sur les comptes déjà alimentés une première fois. */
export function plannedDeposits(pockets: Pocket[], accounts: AccountRecord[]): PlannedDeposit[] {
  return pockets
    .filter((pocket) => pocket.monthly > 0)
    .map((pocket) => ({ pocket, platform: platformForPocket(pocket, accounts) }))
    .filter(({ platform }) => accounts.some((a) => a.platformId === platform.id && a.status === 'alimente'))
    .map(({ pocket, platform }) => ({ pocket, platform, planned: pocket.monthly }))
    .sort((a, b) => (a.platform.envelope === b.platform.envelope ? 0 : a.platform.envelope === 'pea' ? -1 : 1));
}

/** Prochaine date du rappel, à partir d'aujourd'hui (le jour même s'il n'est pas encore passé). */
export function nextReminder(settings: Settings, today = new Date()): Date {
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), settings.reminderDay);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return thisMonth >= startOfToday ? thisMonth : new Date(today.getFullYear(), today.getMonth() + 1, settings.reminderDay);
}

export interface MonthSummary {
  planned: number;
  deposited: number;
  done: number;
  total: number;
}

export function summarize(planned: PlannedDeposit[], checkins: CheckinRecord[]): MonthSummary {
  return {
    planned: planned.reduce((s, p) => s + p.planned, 0),
    deposited: checkins.reduce((s, c) => s + c.deposited, 0),
    done: planned.filter((p) => checkins.some((c) => c.platformId === p.platform.id)).length,
    total: planned.length,
  };
}

/** Message d'aide selon ce qui a été saisi, jamais culpabilisant. */
export function checkinAdvice(checkin: CheckinRecord): string | null {
  if (checkin.status === 'probleme') {
    return 'Vérifie sur la plateforme que le virement est bien arrivé et qu’il restait assez d’argent le jour de l’achat programmé. Si le versement a échoué, tu peux le refaire à la main ce mois-ci, ou simplement attendre le mois prochain.';
  }
  if (checkin.status === 'saute') {
    return 'Pas de souci : un mois sauté ne change presque rien sur la durée. L’important est de reprendre le mois prochain.';
  }
  if (checkin.deposited > checkin.planned) {
    return 'Versement en plus noté. Il rapproche ta prochaine échéance de retrait d’un objectif plus confortable.';
  }
  return null;
}

/** Phrase de contexte du mois, rassurante et sans donnée de marché (l'app n'en a pas). */
const CONTEXT = [
  'Verser chaque mois le même montant, c’est acheter plus de parts quand les prix baissent et moins quand ils montent.',
  'Les variations d’un mois sur l’autre sont normales : ton plan se juge sur plusieurs années.',
  'Si les marchés ont baissé ce mois-ci, ton versement achète plus de parts pour le même prix.',
  'Rien à faire de plus : un plan régulier et peu coûteux bat la plupart des stratégies compliquées.',
];

export function monthContext(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return CONTEXT[(y * 12 + m) % CONTEXT.length];
}
