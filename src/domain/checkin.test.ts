import { emptyAccount, markFunded } from './accounts';
import type { Pocket } from './allocation';
import { checkinAdvice, monthKey, nextReminder, plannedDeposits, previousMonth, summarize } from './checkin';

const av: Pocket = { id: 'retraits', envelope: 'assurance_vie', pct: 40, monthly: 120, initial: 400, securedPct: 20 };
const pea: Pocket = { id: 'long_terme', envelope: 'pea', pct: 60, monthly: 180, initial: 600, securedPct: 0 };
const funded = (id: Parameters<typeof emptyAccount>[0]) => markFunded(emptyAccount(id), '2026-12-02', 100);

describe('mois', () => {
  it('donne le premier jour du mois et le mois précédent', () => {
    expect(monthKey(new Date(2026, 11, 15))).toBe('2026-12-01');
    expect(previousMonth('2027-01-01')).toBe('2026-12-01');
  });
});

describe('versements prévus', () => {
  it('ne compte que les comptes déjà alimentés, PEA d’abord', () => {
    expect(plannedDeposits([av, pea], [])).toEqual([]);
    const list = plannedDeposits([av, pea], [funded('linxea_spirit_2'), funded('trade_republic_pea')]);
    expect(list.map((p) => [p.platform.id, p.planned])).toEqual([
      ['trade_republic_pea', 180],
      ['linxea_spirit_2', 120],
    ]);
  });

  it('résume le mois', () => {
    const list = plannedDeposits([av, pea], [funded('linxea_spirit_2'), funded('trade_republic_pea')]);
    const s = summarize(list, [
      { month: '2026-12-01', platformId: 'trade_republic_pea', planned: 180, status: 'fait', deposited: 230, reportedValue: null },
    ]);
    expect(s).toEqual({ planned: 300, deposited: 230, done: 1, total: 2 });
  });
});

describe('rappel', () => {
  it('tombe ce mois-ci si le jour n’est pas passé, sinon le mois suivant', () => {
    expect(nextReminder({ reminderDay: 5, emailEnabled: true }, new Date(2026, 11, 3))).toEqual(new Date(2026, 11, 5));
    expect(nextReminder({ reminderDay: 5, emailEnabled: true }, new Date(2026, 11, 5, 18))).toEqual(new Date(2026, 11, 5));
    expect(nextReminder({ reminderDay: 5, emailEnabled: true }, new Date(2026, 11, 6))).toEqual(new Date(2027, 0, 5));
  });
});

describe('conseils', () => {
  const base = { month: '2026-12-01', platformId: 'trade_republic_pea' as const, planned: 180, reportedValue: null };
  it('rassure sur un mois sauté et aide sur un problème', () => {
    expect(checkinAdvice({ ...base, status: 'saute', deposited: 0 })).toContain('mois prochain');
    expect(checkinAdvice({ ...base, status: 'probleme', deposited: 0 })).toContain('virement');
    expect(checkinAdvice({ ...base, status: 'fait', deposited: 180 })).toBeNull();
    expect(checkinAdvice({ ...base, status: 'fait', deposited: 250 })).toContain('en plus');
  });
});
