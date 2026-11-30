/**
 * Profil investisseur : réponses au questionnaire, valeurs par défaut,
 * validation de chaque étape et libellés lisibles.
 * Module pur, sans dépendance à l'interface ni à Supabase.
 */

export type Objective = 'revenus' | 'projet' | 'capital';
export type Precaution = 'oui' | 'partiel' | 'non';
export type WithdrawalRhythm = '1an' | '2ans' | '3ans' | '5ans' | 'date' | 'inconnu';
export type WithdrawalRule = 'gains' | 'part_gains';
/** Réponse à un scénario de baisse : vendre, attendre, investir plus. */
export type ScenarioAnswer = 'vendre' | 'attendre' | 'renforcer';
export type TaxBracket = '0' | '11' | '30' | '41' | '45' | 'inconnu';
export type Device = 'mobile' | 'ordinateur' | 'les_deux';
export type BankStyle = 'en_ligne' | 'agence' | 'indifferent';
export type Autonomy = 'automatiser' | 'choisir';

export interface ExistingAccount {
  has: boolean;
  /** Date d'ouverture approximative (AAAA-MM-JJ), utile pour l'ancienneté fiscale. */
  openedOn?: string;
}

export interface ProfileAnswers {
  objectives: Objective[];
  precaution?: Precaution;
  monthly?: number;
  confortableIfUnexpected?: boolean;
  initial?: number;
  rhythm?: WithdrawalRhythm;
  /** Date de retrait si rhythm = 'date' (AAAA-MM-JJ). */
  withdrawalDate?: string;
  rule?: WithdrawalRule;
  /** Part des gains retirée à chaque échéance, en %, si rule = 'part_gains'. */
  gainsShare?: number;
  scenarios: (ScenarioAnswer | undefined)[];
  existing: {
    livret: ExistingAccount;
    pea: ExistingAccount;
    assuranceVie: ExistingAccount;
    cto: ExistingAccount;
    pee: ExistingAccount;
  };
  frenchTaxResident?: boolean;
  taxBracket?: TaxBracket;
  device?: Device;
  bank?: BankStyle;
  autonomy?: Autonomy;
}

export const SCENARIOS = [
  {
    id: 'baisse-22',
    text: 'Tu as investi 5 000 €. En trois mois, ils valent 3 900 €. Que fais-tu ?',
  },
  {
    id: 'baisse-avant-retrait',
    text: 'Ton retrait est prévu dans 2 mois, et tes gains viennent de fondre de moitié. Que fais-tu ?',
  },
  {
    id: 'hausse-voisin',
    text: "Pendant un an, tes placements font +3 %, alors qu'un ami annonce +40 % sur une seule action. Que fais-tu ?",
  },
] as const;

export const SCENARIO_CHOICES: Record<ScenarioAnswer, string> = {
  vendre: 'Je vends pour ne pas perdre davantage',
  attendre: "J'attends sans rien changer",
  renforcer: "J'en profite pour investir un peu plus",
};

export function emptyAnswers(): ProfileAnswers {
  return {
    objectives: [],
    scenarios: [undefined, undefined, undefined],
    existing: {
      livret: { has: false },
      pea: { has: false },
      assuranceVie: { has: false },
      cto: { has: false },
      pee: { has: false },
    },
  };
}

/** Complète des réponses partielles (venant de la base) avec les valeurs par défaut. */
export function normalizeAnswers(raw: unknown): ProfileAnswers {
  const base = emptyAnswers();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<ProfileAnswers>;
  return {
    ...base,
    ...r,
    objectives: Array.isArray(r.objectives) ? r.objectives : [],
    scenarios: [0, 1, 2].map((i) => (Array.isArray(r.scenarios) ? r.scenarios[i] : undefined)),
    existing: { ...base.existing, ...(r.existing ?? {}) },
  };
}

export type RiskProfile = 'prudent' | 'equilibre' | 'dynamique';

/** Profil de risque déduit des scénarios : vendre = 0, attendre = 1, renforcer = 2 points. */
export function riskProfile(a: ProfileAnswers): RiskProfile | undefined {
  if (a.scenarios.some((s) => s === undefined)) return undefined;
  const points = a.scenarios.reduce((sum, s) => sum + (s === 'vendre' ? 0 : s === 'attendre' ? 1 : 2), 0);
  if (points <= 2) return 'prudent';
  if (points <= 4) return 'equilibre';
  return 'dynamique';
}

export const RISK_LABELS: Record<RiskProfile, string> = {
  prudent: 'Prudent : une baisse te pousserait à vendre, on sécurise une partie',
  equilibre: 'Équilibré : tu acceptes des baisses temporaires si tu sais pourquoi',
  dynamique: 'Dynamique : les baisses ne te font pas peur, tu vises le long terme',
};

export const OBJECTIVE_LABELS: Record<Objective, string> = {
  revenus: 'Compléter mes revenus régulièrement',
  projet: 'Financer un projet (voyage, apport…)',
  capital: 'Faire grossir un capital sur le long terme',
};

export const PRECAUTION_LABELS: Record<Precaution, string> = {
  oui: 'Oui, 3 à 6 mois de dépenses de côté',
  partiel: 'En partie',
  non: 'Non, pas encore',
};

export const RHYTHM_LABELS: Record<WithdrawalRhythm, string> = {
  '1an': 'Tous les ans',
  '2ans': 'Tous les 2 ans',
  '3ans': 'Tous les 3 ans',
  '5ans': 'Tous les 5 ans ou plus',
  date: 'À une date précise',
  inconnu: 'Je ne sais pas encore',
};

export const RULE_LABELS: Record<WithdrawalRule, string> = {
  gains: 'Seulement les gains, le capital reste investi',
  part_gains: 'Une partie des gains seulement',
};

export const TAX_LABELS: Record<TaxBracket, string> = {
  '0': '0 % (non imposable)',
  '11': '11 %',
  '30': '30 %',
  '41': '41 %',
  '45': '45 %',
  inconnu: 'Je ne sais pas',
};

export const DEVICE_LABELS: Record<Device, string> = {
  mobile: 'Surtout sur mon téléphone',
  ordinateur: 'Surtout sur ordinateur',
  les_deux: 'Les deux',
};

export const BANK_LABELS: Record<BankStyle, string> = {
  en_ligne: 'Banque en ligne, frais réduits',
  agence: 'Une banque avec agence',
  indifferent: 'Peu importe, le moins cher',
};

export const AUTONOMY_LABELS: Record<Autonomy, string> = {
  automatiser: 'Automatiser au maximum',
  choisir: 'Choisir moi-même mes placements',
};

export const EXISTING_LABELS: Record<keyof ProfileAnswers['existing'], string> = {
  livret: 'Livret A ou LDDS',
  pea: 'PEA',
  assuranceVie: 'Assurance-vie',
  cto: 'Compte-titres',
  pee: "Plan d'épargne entreprise",
};

/** Étapes du questionnaire, dans l'ordre. */
export const STEPS = [
  'accueil',
  'objectif',
  'precaution',
  'mensuel',
  'depart',
  'retrait',
  'risque',
  'existant',
  'fiscalite',
  'preferences',
  'fiche',
] as const;
export type StepId = (typeof STEPS)[number];

export const MIN_MONTHLY = 10;
export const MAX_MONTHLY = 100_000;

/**
 * Vérifie qu'une étape est complète. Retourne un message à afficher,
 * ou null si l'utilisateur peut passer à la suivante.
 */
export function stepError(step: StepId, a: ProfileAnswers, today = new Date()): string | null {
  switch (step) {
    case 'accueil':
    case 'fiche':
      return null;
    case 'objectif':
      return a.objectives.length ? null : 'Choisis au moins un objectif.';
    case 'precaution':
      return a.precaution ? null : 'Choisis une réponse.';
    case 'mensuel':
      if (a.monthly === undefined || !Number.isFinite(a.monthly)) return 'Indique un montant mensuel.';
      if (a.monthly < MIN_MONTHLY) return `Le montant doit être d'au moins ${MIN_MONTHLY} €.`;
      if (a.monthly > MAX_MONTHLY) return 'Ce montant semble trop élevé, vérifie-le.';
      if (a.confortableIfUnexpected === undefined) return 'Réponds à la question de confort.';
      return null;
    case 'depart':
      if (a.initial !== undefined && (a.initial < 0 || !Number.isFinite(a.initial))) return 'Montant invalide.';
      return null;
    case 'retrait':
      if (!a.rhythm) return 'Choisis un rythme de retrait.';
      if (a.rhythm === 'date') {
        if (!a.withdrawalDate) return 'Indique la date de retrait.';
        if (new Date(a.withdrawalDate) <= today) return 'La date doit être dans le futur.';
      }
      if (!a.rule) return 'Choisis ce que tu veux retirer.';
      if (a.rule === 'part_gains' && !(a.gainsShare && a.gainsShare > 0 && a.gainsShare < 100)) {
        return 'Indique la part des gains à retirer (entre 1 et 99 %).';
      }
      return null;
    case 'risque':
      return a.scenarios.every((s) => s !== undefined) ? null : 'Réponds aux trois scénarios.';
    case 'existant':
      return null;
    case 'fiscalite':
      if (a.frenchTaxResident === undefined) return 'Indique si tu es résident fiscal en France.';
      return null;
    case 'preferences':
      return a.device && a.bank && a.autonomy ? null : 'Réponds aux trois questions.';
  }
}

/** Première étape incomplète, ou la fiche si tout est rempli. */
export function firstIncompleteStep(a: ProfileAnswers): number {
  const i = STEPS.findIndex((s) => stepError(s, a) !== null);
  return i === -1 ? STEPS.length - 1 : i;
}

export function isComplete(a: ProfileAnswers): boolean {
  return STEPS.every((s) => stepError(s, a) === null);
}

/** Nombre d'années pleines entre deux dates (AAAA-MM-JJ ou Date). */
export function yearsBetween(from: string | Date, to: Date): number {
  const f = new Date(from);
  let years = to.getFullYear() - f.getFullYear();
  if (to.getMonth() < f.getMonth() || (to.getMonth() === f.getMonth() && to.getDate() < f.getDate())) years -= 1;
  return years;
}

export function formatEuros(n: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
}
