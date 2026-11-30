import { completeAnswers } from './fixtures';
import {
  emptyAnswers,
  firstIncompleteStep,
  isComplete,
  normalizeAnswers,
  riskProfile,
  stepError,
  STEPS,
  yearsBetween,
} from './profile';

const today = new Date('2026-11-30T12:00:00');

describe('riskProfile', () => {
  it('est indéfini tant que les trois scénarios ne sont pas remplis', () => {
    expect(riskProfile(emptyAnswers())).toBeUndefined();
  });
  it('classe selon les points', () => {
    expect(riskProfile(completeAnswers({ scenarios: ['vendre', 'vendre', 'renforcer'] }))).toBe('prudent');
    expect(riskProfile(completeAnswers({ scenarios: ['attendre', 'attendre', 'attendre'] }))).toBe('equilibre');
    expect(riskProfile(completeAnswers({ scenarios: ['renforcer', 'renforcer', 'attendre'] }))).toBe('dynamique');
  });
});

describe('stepError', () => {
  it('accepte un profil complet', () => {
    expect(isComplete(completeAnswers())).toBe(true);
    expect(firstIncompleteStep(completeAnswers())).toBe(STEPS.indexOf('fiche'));
  });
  it('commence à l’objectif pour un profil vide', () => {
    expect(firstIncompleteStep(emptyAnswers())).toBe(STEPS.indexOf('objectif'));
  });
  it('refuse un mensuel trop faible', () => {
    expect(stepError('mensuel', completeAnswers({ monthly: 5 }), today)).toMatch(/au moins/);
  });
  it('exige une date future pour un retrait à date', () => {
    expect(stepError('retrait', completeAnswers({ rhythm: 'date' }), today)).toMatch(/date/);
    expect(stepError('retrait', completeAnswers({ rhythm: 'date', withdrawalDate: '2025-01-01' }), today)).toMatch(
      /futur/,
    );
    expect(stepError('retrait', completeAnswers({ rhythm: 'date', withdrawalDate: '2030-06-01' }), today)).toBeNull();
  });
  it('exige une part de gains entre 1 et 99 %', () => {
    expect(stepError('retrait', completeAnswers({ rule: 'part_gains' }), today)).toMatch(/part/);
    expect(stepError('retrait', completeAnswers({ rule: 'part_gains', gainsShare: 50 }), today)).toBeNull();
  });
});

describe('normalizeAnswers', () => {
  it('complète des réponses partielles', () => {
    const a = normalizeAnswers({ monthly: 100, existing: { pea: { has: true } } });
    expect(a.monthly).toBe(100);
    expect(a.scenarios).toHaveLength(3);
    expect(a.existing.pea.has).toBe(true);
    expect(a.existing.livret.has).toBe(false);
  });
  it('résiste à une valeur invalide', () => {
    expect(normalizeAnswers(null)).toEqual(emptyAnswers());
  });
});

describe('yearsBetween', () => {
  it('compte les années pleines', () => {
    expect(yearsBetween('2021-12-01', today)).toBe(4);
    expect(yearsBetween('2021-11-30', today)).toBe(5);
  });
});
