import { emptyAccount, markFunded, markSubmitted, platformForPocket } from './accounts';
import { answersChanged, envelopeChanges, platformActions } from './adjust';
import type { Pocket } from './allocation';
import { completeAnswers } from './fixtures';

const av = (monthly: number, pct = 40): Pocket => ({ id: 'retraits', envelope: 'assurance_vie', pct, monthly, initial: 0, securedPct: 20 });
const pea = (monthly: number, pct = 60): Pocket => ({ id: 'long_terme', envelope: 'pea', pct, monthly, initial: 0, securedPct: 0 });
const funded = (id: Parameters<typeof emptyAccount>[0]) => markFunded(emptyAccount(id), '2026-12-02', 500);

describe('plateforme d’une poche', () => {
  it('garde le compte déjà ouvert même si le montant passe sous son minimum', () => {
    // 60 €/mois : Linxea (minimum 100 €) n'est plus conseillée, mais le compte existe déjà.
    expect(platformForPocket(av(60), []).id).toBe('lucya_cardif');
    expect(platformForPocket(av(60), [funded('linxea_spirit_2')]).id).toBe('linxea_spirit_2');
  });
});

describe('changements', () => {
  it('compare avant et après par enveloppe', () => {
    expect(envelopeChanges([av(120), pea(180)], [av(160), pea(240)])).toEqual([
      { envelope: 'pea', before: { monthly: 180, pct: 60 }, after: { monthly: 240, pct: 60 } },
      { envelope: 'assurance_vie', before: { monthly: 120, pct: 40 }, after: { monthly: 160, pct: 40 } },
    ]);
  });

  it('dit quoi faire sur chaque plateforme', () => {
    const accounts = [funded('trade_republic_pea'), markSubmitted(emptyAccount('linxea_spirit_2'))];
    const actions = platformActions([av(120), pea(180)], [av(160), pea(240)], accounts);
    expect(actions.map((a) => a.kind)).toEqual(['modifier', 'continuer']);
    expect(actions[0].text).toMatch(/passe ton versement programmé de 180\s€ à 240\s€/);
  });

  it('arrête un versement sans rien retirer, et ouvre une nouvelle enveloppe', () => {
    const stop = platformActions([av(120), pea(180)], [pea(300, 100)], [funded('trade_republic_pea'), funded('linxea_spirit_2')]);
    expect(stop.find((a) => a.kind === 'arreter')?.text).toMatch(/Ne retire rien/);
    const open = platformActions([pea(300, 100)], [av(120), pea(180)], [funded('trade_republic_pea')]);
    expect(open.find((a) => a.kind === 'ouvrir')?.platform.id).toBe('linxea_spirit_2');
  });

  it('prévient sous le minimum de versement', () => {
    const [a] = platformActions([av(120), pea(180)], [av(60), pea(90)], [funded('linxea_spirit_2'), funded('trade_republic_pea')]).filter(
      (x) => x.platform.id === 'linxea_spirit_2',
    );
    expect(a.warning).toMatch(/au moins 100\s€/);
  });

  it('détecte un changement de réponse', () => {
    const a = completeAnswers();
    expect(answersChanged(a, { ...a })).toBe(false);
    expect(answersChanged(a, { ...a, monthly: (a.monthly ?? 0) + 50 })).toBe(true);
  });
});
