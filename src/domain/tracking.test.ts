import { emptyAccount, markFunded } from './accounts';
import type { Pocket } from './allocation';
import type { CheckinRecord } from './checkin';
import {
  addMonths,
  isReviewDue,
  livretAValue,
  milestoneFor,
  nextReviewOn,
  rateOn,
  rebalanceAdvice,
  splitCheck,
  summarizeTracking,
  verdict,
} from './tracking';

const day = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const checkin = (c: Partial<CheckinRecord> & Pick<CheckinRecord, 'month' | 'platformId'>): CheckinRecord => ({
  planned: 100,
  status: 'fait',
  deposited: 100,
  reportedValue: null,
  ...c,
});

describe('dates', () => {
  it('ajoute des mois en restant dans le mois visé', () => {
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonths('2026-12-02', 60)).toBe('2031-12-02');
  });
});

describe('Livret A', () => {
  it('prend le taux en vigueur à la date', () => {
    expect(rateOn('2026-01-31')).toBe(1.7);
    expect(rateOn('2026-02-01')).toBe(1.5);
    expect(rateOn('2026-11-30')).toBe(1.7);
  });

  it('compte les intérêts par quinzaine et les ajoute au 31 décembre', () => {
    // Janvier à 1,7 %, février à juillet à 1,5 %, août à décembre à 1,7 %.
    expect(livretAValue([{ on: '2026-01-01', amount: 1000 }], day('2027-01-01'))).toBe(1016);
  });

  it('fait attendre la quinzaine suivante', () => {
    // Versé le 2 : ne rapporte qu'à partir du 16, donc rien encore le 16.
    expect(livretAValue([{ on: '2026-12-02', amount: 1000 }], day('2026-12-16'))).toBe(1000);
    expect(livretAValue([{ on: '2026-12-02', amount: 1200 }], day('2027-01-01'))).toBe(1200.85);
  });
});

describe('synthèse', () => {
  const accounts = [
    markFunded(emptyAccount('trade_republic_pea'), '2026-12-02', 600),
    markFunded(emptyAccount('linxea_spirit_2'), '2026-12-10', 500),
    emptyAccount('bourse_direct_pea'),
  ];
  const checkins = [
    checkin({ month: '2027-01-01', platformId: 'trade_republic_pea', deposited: 180 }),
    checkin({ month: '2027-02-01', platformId: 'trade_republic_pea', deposited: 180, reportedValue: 1000 }),
    checkin({ month: '2027-01-01', platformId: 'linxea_spirit_2', status: 'saute', deposited: 0 }),
    checkin({ month: '2027-02-01', platformId: 'linxea_spirit_2', deposited: 120 }),
  ];
  const today = day('2027-02-20');

  it('additionne versements, valeur connue et régularité', () => {
    const s = summarizeTracking(accounts, checkins, today);
    expect(s.accounts.map((a) => a.platform.id)).toEqual(['trade_republic_pea', 'linxea_spirit_2']);
    expect(s.deposited).toBe(600 + 360 + 500 + 120);
    expect(s.value).toBe(1000);
    expect(s.depositedWithValue).toBe(960);
    expect(s.missingValue.map((p) => p.id)).toEqual(['linxea_spirit_2']);
    // Janvier terminé + février noté, pour chacun des deux comptes (décembre : premier versement).
    expect(s.monthsDue).toBe(4);
    expect(s.monthsDone).toBe(3);
    expect(verdict(s)).toBe('devant');
  });

  it('compare la répartition au plan et conseille sans vendre', () => {
    const av: Pocket = { id: 'retraits', envelope: 'assurance_vie', pct: 40, monthly: 120, initial: 0, securedPct: 20 };
    const pea: Pocket = { id: 'long_terme', envelope: 'pea', pct: 60, monthly: 180, initial: 0, securedPct: 0 };
    const s = summarizeTracking(accounts, checkins, today);
    const split = splitCheck([av, pea], s);
    expect(split.basis).toBe('versements');
    expect(split.lines).toEqual([
      { envelope: 'assurance_vie', plannedPct: 40, actualPct: 39 },
      { envelope: 'pea', plannedPct: 60, actualPct: 61 },
    ]);
    expect(rebalanceAdvice(split.lines)).toBeNull();
    expect(rebalanceAdvice([{ envelope: 'pea', plannedPct: 60, actualPct: 45 }])).toMatch(/verse un peu plus sur le PEA/);
  });

  it('donne les dates clés', () => {
    expect(milestoneFor('pea', '2026-12-02').on).toBe('2031-12-02');
    expect(milestoneFor('assurance_vie', '2026-12-10').on).toBe('2034-12-10');
  });
});

describe('bilan', () => {
  it('tous les 6 mois les deux premières années, puis tous les ans', () => {
    const start = '2026-12-02';
    expect(nextReviewOn(start, null)).toBe('2027-06-02');
    expect(nextReviewOn(start, '2027-06-05')).toBe('2027-12-02');
    // Fait un peu en avance : compte pour l'échéance.
    expect(nextReviewOn(start, '2027-11-20')).toBe('2028-06-02');
    expect(nextReviewOn(start, '2028-12-02')).toBe('2029-12-02');
    expect(nextReviewOn(start, '2029-12-01')).toBe('2030-12-02');
  });

  it('n’est dû qu’une fois l’échéance arrivée', () => {
    expect(isReviewDue(null, null, day('2030-01-01'))).toBe(false);
    expect(isReviewDue('2026-12-02', null, day('2027-06-01'))).toBe(false);
    expect(isReviewDue('2026-12-02', null, day('2027-06-02'))).toBe(true);
    expect(isReviewDue('2026-12-02', '2027-06-02', day('2027-07-01'))).toBe(false);
  });
});
