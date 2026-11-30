import type { Pocket } from './allocation';
import { PLATFORMS, estimateCost, platformWarnings, platformsFor, recommendedPlatform, verificationText } from './platforms';
import checks from '../data/fee-checks.json';

const av = (monthly: number, initial = 0, securedPct = 20): Pocket => ({
  id: 'retraits',
  envelope: 'assurance_vie',
  pct: 40,
  monthly,
  initial,
  securedPct,
});
const pea = (monthly: number, initial = 0): Pocket => ({
  id: 'long_terme',
  envelope: 'pea',
  pct: 60,
  monthly,
  initial,
  securedPct: 0,
});
const byId = (id: string) => PLATFORMS.find((p) => p.id === id)!;

describe('catalogue', () => {
  it('a une plateforme principale et une alternative par enveloppe', () => {
    expect(platformsFor('pea').map((p) => p.id)).toEqual(['trade_republic_pea', 'bourse_direct_pea']);
    expect(platformsFor('assurance_vie').map((p) => p.id)).toEqual(['linxea_spirit_2', 'lucya_cardif']);
  });

  it('a une vérification automatique pour chaque plateforme marquée comme telle', () => {
    for (const p of PLATFORMS) expect(p.id in checks).toBe(p.autoCheck);
  });
});

describe('recommandation', () => {
  it('garde Linxea Spirit 2 dès 100 € par mois', () => {
    expect(recommendedPlatform(av(120)).id).toBe('linxea_spirit_2');
  });

  it('passe à Lucya Cardif sous le minimum de Linxea', () => {
    expect(recommendedPlatform(av(80)).id).toBe('lucya_cardif');
  });

  it('garde Trade Republic pour le PEA, quel que soit le montant', () => {
    expect(recommendedPlatform(pea(20)).id).toBe('trade_republic_pea');
  });
});

describe('coût estimé', () => {
  it('est nul pour un plan Trade Republic', () => {
    expect(estimateCost(byId('trade_republic_pea'), pea(180, 600)).total).toBe(0);
  });

  it('compte 0,5 % par ordre de moins de 198 € chez Bourse Direct', () => {
    // 12 ordres de 150 € à 0,75 €.
    expect(estimateCost(byId('bourse_direct_pea'), pea(150)).orders).toBe(9);
  });

  it('ne compte les frais de l’assurance-vie que sur la partie en ETF', () => {
    // 120 €/mois, 20 % sur le fonds en euros : 96 € par mois en ETF.
    const c = estimateCost(byId('linxea_spirit_2'), av(120, 0, 20));
    expect(c.orders).toBeCloseTo(12 * 96 * 0.0006, 2);
    expect(c.management).toBeCloseTo(96 * 6.5 * 0.005, 2);
    expect(c.per10k).toBe(50);
  });
});

describe('alertes', () => {
  it('signale le premier versement minimum de 500 €', () => {
    const w = platformWarnings(byId('linxea_spirit_2'), av(120, 0));
    expect(w.map((x) => x.text).join()).toMatch(/500\s€/);
  });

  it('ne dit rien quand le plan respecte les minimums', () => {
    expect(platformWarnings(byId('linxea_spirit_2'), av(120, 600))).toEqual([]);
  });
});

describe('vérification', () => {
  const linxea = byId('linxea_spirit_2');

  it('indique quand les tarifs n’ont pas encore été vérifiés', () => {
    expect(verificationText(linxea, { checkedAt: null, results: {} }).text).toContain('Pas encore vérifiés');
  });

  it('date la vérification réussie', () => {
    const v = verificationText(linxea, { checkedAt: '2026-12-07T06:00:00Z', results: { linxea_spirit_2: { status: 'ok' } } });
    expect(v.level).toBe('ok');
    expect(v.text).toContain('7 décembre 2026');
  });

  it('alerte quand la page officielle a changé', () => {
    const v = verificationText(linxea, {
      checkedAt: '2026-12-07T06:00:00Z',
      results: { linxea_spirit_2: { status: 'changed', missing: ['3,08 %'] } },
    });
    expect(v.level).toBe('attention');
  });

  it('renvoie vers l’application pour Trade Republic', () => {
    expect(verificationText(byId('trade_republic_pea'), { checkedAt: null, results: {} }).text).toContain('comparateur');
  });
});
