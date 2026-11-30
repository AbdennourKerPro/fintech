import { computeAllocation, suggestedRetraitsPct } from './allocation';
import { completeAnswers } from './fixtures';

const today = new Date('2026-11-30T12:00:00');

function pockets(a: ReturnType<typeof computeAllocation>) {
  return Object.fromEntries(a.pockets.map((p) => [p.id, p]));
}

describe('règle de départ par rythme', () => {
  it.each([
    ['1an', 50],
    ['2ans', 40],
    ['3ans', 30],
    ['5ans', 0],
    ['inconnu', 30],
  ] as const)('%s → %i %% en poche retraits', (rhythm, pct) => {
    expect(suggestedRetraitsPct(completeAnswers({ rhythm }), today).pct).toBe(pct);
  });

  it('dépend du délai pour une date précise', () => {
    const at = (withdrawalDate: string) =>
      suggestedRetraitsPct(completeAnswers({ rhythm: 'date', withdrawalDate }), today).pct;
    expect(at('2027-06-01')).toBe(50);
    expect(at('2029-01-01')).toBe(40);
    expect(at('2030-01-01')).toBe(30);
    expect(at('2032-01-01')).toBe(0);
  });

  it('met tout sur un PEA existant de plus de 5 ans', () => {
    const a = completeAnswers({
      rhythm: '1an',
      existing: { ...completeAnswers().existing, pea: { has: true, openedOn: '2020-03-01' } },
    });
    expect(suggestedRetraitsPct(a, today).pct).toBe(0);
  });
});

describe('computeAllocation', () => {
  it('répartit 200 € tous les 2 ans en 80 / 120', () => {
    const alloc = computeAllocation(completeAnswers(), { today });
    const p = pockets(alloc);
    expect(p.retraits).toMatchObject({ envelope: 'assurance_vie', pct: 40, monthly: 80, securedPct: 20 });
    expect(p.long_terme).toMatchObject({ envelope: 'pea', pct: 60, monthly: 120 });
    expect(alloc.alerts).toEqual([]);
  });

  it('arrondit à 5 € et garde le total exact', () => {
    const alloc = computeAllocation(completeAnswers({ monthly: 137, rhythm: '3ans' }), { today });
    const p = pockets(alloc);
    expect(p.retraits.monthly).toBe(40);
    expect(p.retraits.monthly + p.long_terme.monthly).toBe(137);
  });

  it('répartit aussi le montant de départ', () => {
    const p = pockets(computeAllocation(completeAnswers({ initial: 1000 }), { today }));
    expect(p.retraits.initial).toBe(400);
    expect(p.long_terme.initial).toBe(600);
  });

  it('applique le réglage du curseur', () => {
    const alloc = computeAllocation(completeAnswers(), { today, retraitsPctOverride: 23 });
    expect(alloc.suggestedRetraitsPct).toBe(40);
    expect(pockets(alloc).retraits.pct).toBe(25);
    expect(alloc.reasons.some((r) => r.includes("25 %"))).toBe(true);
  });

  it('ne garde qu’une enveloppe sous 50 € par mois', () => {
    const short = computeAllocation(completeAnswers({ monthly: 30, rhythm: '1an' }), { today });
    expect(short.pockets.map((p) => p.envelope)).toEqual(['assurance_vie']);
    const long = computeAllocation(completeAnswers({ monthly: 30, rhythm: '3ans' }), { today });
    expect(long.pockets.map((p) => p.envelope)).toEqual(['pea']);
    expect(long.alerts.some((x) => x.text.includes('une seule enveloppe'))).toBe(true);
  });

  it('sécurise davantage pour un profil prudent', () => {
    const alloc = computeAllocation(completeAnswers({ scenarios: ['vendre', 'vendre', 'attendre'] }), { today });
    expect(pockets(alloc).retraits.securedPct).toBe(50);
  });

  it('signale les situations à risque', () => {
    const alloc = computeAllocation(
      completeAnswers({ precaution: 'non', frenchTaxResident: false, confortableIfUnexpected: false, rhythm: '1an' }),
      { today },
    );
    const levels = alloc.alerts.map((x) => x.level);
    expect(levels).toContain('bloquant');
    expect(alloc.alerts.some((x) => x.text.includes('précaution'))).toBe(true);
    expect(alloc.alerts.some((x) => x.text.includes('140'))).toBe(true);
    expect(alloc.alerts.some((x) => x.text.includes('première année'))).toBe(true);
  });

  it('rappelle d’ouvrir le PEA en premier quand il n’existe pas', () => {
    const alloc = computeAllocation(completeAnswers(), { today });
    expect(alloc.reasons.some((r) => r.includes('Ouvre ton PEA en premier'))).toBe(true);
  });

  it('donne la date des 5 ans d’un PEA récent', () => {
    const alloc = computeAllocation(
      completeAnswers({ existing: { ...completeAnswers().existing, pea: { has: true, openedOn: '2024-03-15' } } }),
      { today },
    );
    expect(alloc.reasons.some((r) => r.includes('15 mars 2029'))).toBe(true);
  });
});
