import { emptyAnswers, type ProfileAnswers } from './profile';

/** Profil complet de référence pour les tests. */
export function completeAnswers(overrides: Partial<ProfileAnswers> = {}): ProfileAnswers {
  return {
    ...emptyAnswers(),
    objectives: ['revenus'],
    precaution: 'oui',
    monthly: 200,
    confortableIfUnexpected: true,
    initial: 0,
    rhythm: '2ans',
    rule: 'gains',
    scenarios: ['attendre', 'attendre', 'attendre'],
    frenchTaxResident: true,
    taxBracket: '30',
    device: 'mobile',
    bank: 'en_ligne',
    autonomy: 'automatiser',
    ...overrides,
  };
}
