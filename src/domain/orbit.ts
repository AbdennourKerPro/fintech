/**
 * L'orbite de l'accueil : les 12 derniers mois, du plus ancien au mois en cours,
 * avec l'état des versements de chacun. Module pur.
 */
import type { AccountRecord } from './accounts';
import type { CheckinRecord } from './checkin';
import { monthKey, previousMonth } from './checkin';

export type MonthState = 'fait' | 'partiel' | 'saute' | 'manque' | 'avant' | 'en_cours';

export interface OrbitMonth {
  month: string;
  state: MonthState;
}

export function orbitMonths(accounts: AccountRecord[], checkins: CheckinRecord[], today = new Date()): OrbitMonth[] {
  const current = monthKey(today);
  const funded = accounts.filter((a) => a.status === 'alimente' && a.fundedOn);
  const keys: string[] = [current];
  while (keys.length < 12) keys.unshift(previousMonth(keys[0]));

  return keys.map((month) => {
    // Comptes déjà alimentés ce mois-là.
    const active = funded.filter((a) => `${a.fundedOn!.slice(0, 7)}-01` <= month);
    const own = checkins.filter((c) => c.month === month && active.some((a) => a.platformId === c.platformId));
    if (active.length === 0) return { month, state: 'avant' };
    // Le mois de l'ouverture compte comme versé : c'est celui du premier versement.
    const paid = active.filter(
      (a) =>
        `${a.fundedOn!.slice(0, 7)}-01` === month ||
        own.some((c) => c.platformId === a.platformId && c.status !== 'saute' && c.deposited > 0),
    ).length;
    const skipped = own.filter((c) => c.status === 'saute').length;
    if (paid >= active.length) return { month, state: 'fait' };
    if (month === current) return { month, state: 'en_cours' };
    if (paid > 0) return { month, state: 'partiel' };
    if (skipped > 0) return { month, state: 'saute' };
    return { month, state: 'manque' };
  });
}
