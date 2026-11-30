import type { Pocket } from './allocation';
import {
  accountsToOpen,
  daysWaiting,
  emptyAccount,
  firstDepositAdvice,
  markFunded,
  markOpened,
  markSubmitted,
  nextAccount,
  stepBack,
  toggleStep,
} from './accounts';
import { guideStepIds } from './guideTypes';
import { GUIDES } from './guides';
import { PLATFORMS } from './platforms';

const av: Pocket = { id: 'retraits', envelope: 'assurance_vie', pct: 40, monthly: 120, initial: 400, securedPct: 20 };
const pea: Pocket = { id: 'long_terme', envelope: 'pea', pct: 60, monthly: 180, initial: 600, securedPct: 0 };

describe('ordre d’ouverture', () => {
  it('met le PEA en premier', () => {
    expect(accountsToOpen([av, pea], []).map((x) => x.platform.id)).toEqual(['trade_republic_pea', 'linxea_spirit_2']);
  });

  it('passe au compte suivant une fois le premier alimenté', () => {
    const funded = markFunded(emptyAccount('trade_republic_pea'), '2026-12-02', 50);
    expect(nextAccount(accountsToOpen([av, pea], [funded]))?.platform.id).toBe('linxea_spirit_2');
    expect(nextAccount(accountsToOpen([pea], [funded]))).toBeUndefined();
  });
});

describe('états d’un compte', () => {
  it('passe en cours à la première case cochée, et y reste si on décoche', () => {
    const a = toggleStep(emptyAccount('linxea_spirit_2'), 'lx-doc-id');
    expect(a.status).toBe('en_cours');
    expect(toggleStep(a, 'lx-doc-id')).toMatchObject({ status: 'en_cours', doneSteps: [] });
  });

  it('suit le dossier jusqu’au premier versement, et sait revenir en arrière', () => {
    const sent = markSubmitted(emptyAccount('linxea_spirit_2'), new Date('2026-12-01T10:00:00Z'));
    expect(daysWaiting(sent, new Date('2026-12-08T10:00:00Z'))).toBe(7);
    const opened = markOpened(sent, '2026-12-04');
    const funded = markFunded(opened, '2026-12-05', 500);
    expect(funded).toMatchObject({ status: 'alimente', openedOn: '2026-12-04', fundedOn: '2026-12-05', firstDeposit: 500 });
    expect(stepBack(funded)).toMatchObject({ status: 'ouvert', fundedOn: null });
    expect(stepBack(stepBack(funded))).toMatchObject({ status: 'en_attente', openedOn: null });
  });
});

describe('premier versement conseillé', () => {
  const linxea = PLATFORMS.find((p) => p.id === 'linxea_spirit_2')!;
  const tr = PLATFORMS.find((p) => p.id === 'trade_republic_pea')!;

  it('respecte le minimum d’ouverture de l’assurance-vie', () => {
    expect(firstDepositAdvice(linxea, av)).toBe(500);
  });

  it('reprend la part du montant de départ, ou le premier mois sans montant de départ', () => {
    expect(firstDepositAdvice(tr, pea)).toBe(600);
    expect(firstDepositAdvice(tr, { ...pea, initial: 0 })).toBe(180);
  });
});

describe('guides', () => {
  it('existent pour chaque plateforme, avec des étapes aux identifiants uniques', () => {
    for (const p of PLATFORMS) {
      const ids = guideStepIds(GUIDES[p.id]);
      expect(ids.length).toBeGreaterThan(5);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
