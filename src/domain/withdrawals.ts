/**
 * Retraits : quand retirer, combien (les gains seulement, ou une part des gains),
 * l'impôt estimé et ce qui arrive vraiment sur le compte courant.
 * Module pur.
 */
import type { Envelope } from './allocation';
import type { ProfileAnswers } from './profile';
import { addMonths, toIso } from './tracking';

/**
 * Règles fiscales relevées le 1er décembre 2026 :
 * - service-public.gouv.fr F2385 (PEA, vérifié le 22 mai 2026) ;
 * - impots.gouv.fr, « J'ai un PEA, les retraits sont-ils imposables ? » (modifié le 17 juillet 2026) ;
 * - invesse.fr et hagnere-patrimoine.fr pour l'assurance-vie (prélèvements sociaux restés à 17,2 %).
 */
export const TAX = {
  /** Prélèvements sociaux sur les gains d'assurance-vie, en %. */
  avSocial: 17.2,
  /** Prélèvements sociaux sur les gains du PEA depuis le 1er janvier 2026, en %. */
  peaSocial: 18.6,
  /** Impôt sur le revenu au prélèvement forfaitaire unique, en %. */
  flatIncomeTax: 12.8,
  /** Assurance-vie de plus de 8 ans : impôt sur le revenu réduit, en %, jusqu'à 150 000 € versés. */
  avAfter8Rate: 7.5,
  /** Abattement annuel sur les gains d'assurance-vie de plus de 8 ans (personne seule). */
  avAfter8Allowance: 4600,
  recordedOn: '2026-12-01',
  sources: 'service-public.gouv.fr (fiche PEA), impots.gouv.fr, invesse.fr, hagnere-patrimoine.fr',
};

export interface WithdrawalRecord {
  id?: string;
  platformId: string;
  /** Date de la demande. */
  doneOn: string;
  /** Montant brut demandé. */
  amount: number;
  /** Valeur du compte juste avant le retrait. */
  valueBefore: number;
  /** Part de gains contenue dans le retrait (le reste est du capital rendu). */
  gainPart: number;
}

/** Années pleines entre deux dates AAAA-MM-JJ. */
export function fullYears(from: string, to: string): number {
  let years = Number(to.slice(0, 4)) - Number(from.slice(0, 4));
  if (to.slice(5) < from.slice(5)) years -= 1;
  return years;
}

/** Versements encore « dans » le compte : versé moins la part de capital déjà retirée. */
export function netPremiums(deposited: number, withdrawals: WithdrawalRecord[]): number {
  return deposited - withdrawals.reduce((s, w) => s + (w.amount - w.gainPart), 0);
}

/** Gains latents : valeur moins versements encore dans le compte, jamais négatif. */
export function latentGains(value: number, premiums: number): number {
  return Math.max(0, Math.round((value - premiums) * 100) / 100);
}

/** Montant à retirer selon la règle du profil : tous les gains, ou une part. Arrondi à l'euro inférieur. */
export function proposedAmount(gains: number, answers: Pick<ProfileAnswers, 'rule' | 'gainsShare'>): number {
  const share = answers.rule === 'part_gains' ? (answers.gainsShare ?? 50) / 100 : 1;
  return Math.floor(gains * share);
}

export interface TaxEstimate {
  /** Part de gains dans le retrait (au prorata de la valeur). */
  gainPart: number;
  social: number;
  incomeTax: number;
  net: number;
  /** Retrait impossible sans conséquence lourde (PEA de moins de 5 ans). */
  blocked: string | null;
  notes: string[];
}

/**
 * Estimation de l'impôt d'un retrait partiel. La part de gains est calculée au prorata :
 * retrait × gains / valeur. L'impôt sur le revenu suppose le prélèvement forfaitaire,
 * qui est le cas par défaut.
 */
export function estimateTax(
  envelope: Envelope,
  ageYears: number,
  amount: number,
  value: number,
  premiums: number,
  allowanceUsed = 0,
): TaxEstimate {
  const gains = Math.max(0, value - premiums);
  const gainPart = value > 0 ? round2((amount * gains) / value) : 0;
  const notes: string[] = [];
  let social = 0;
  let incomeTax = 0;
  let blocked: string | null = null;

  if (envelope === 'pea') {
    if (ageYears < 5) {
      blocked =
        'Ton PEA a moins de 5 ans : un retrait, même petit, le fermerait et ferait perdre son avantage fiscal. Attends ses 5 ans.';
      social = round2((gainPart * TAX.peaSocial) / 100);
      incomeTax = round2((gainPart * TAX.flatIncomeTax) / 100);
    } else {
      social = round2((gainPart * TAX.peaSocial) / 100);
      notes.push(`PEA de plus de 5 ans : pas d’impôt sur le revenu, seulement ${fmtPct(TAX.peaSocial)} de prélèvements sociaux sur la part de gains. Le PEA reste ouvert et tu peux continuer à verser.`);
    }
  } else {
    social = round2((gainPart * TAX.avSocial) / 100);
    if (ageYears < 8) {
      incomeTax = round2((gainPart * TAX.flatIncomeTax) / 100);
      notes.push(
        `Contrat de moins de 8 ans : ${fmtPct(TAX.flatIncomeTax)} d’impôt sur le revenu et ${fmtPct(TAX.avSocial)} de prélèvements sociaux sur la part de gains seulement, pas sur tout le montant.`,
      );
      notes.push(
        'L’assureur retient l’impôt au moment du retrait, puis il est ajusté avec ta déclaration de revenus. Si ton revenu fiscal de référence est sous 25 000 € (personne seule), tu peux demander à en être dispensé.',
      );
    } else {
      const taxable = Math.max(0, gainPart - Math.max(0, TAX.avAfter8Allowance - allowanceUsed));
      incomeTax = round2((taxable * TAX.avAfter8Rate) / 100);
      notes.push(
        `Contrat de plus de 8 ans : les ${TAX.avAfter8Allowance.toLocaleString('fr-FR')} premiers euros de gains retirés chaque année ne paient pas d’impôt sur le revenu (seulement ${fmtPct(TAX.avSocial)} de prélèvements sociaux).`,
      );
    }
    notes.push('Sur le fonds en euros, les prélèvements sociaux sont déjà retenus chaque année : l’impôt réel sera un peu plus bas que cette estimation.');
  }
  return { gainPart, social, incomeTax, net: round2(amount - social - incomeTax), blocked, notes };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function fmtPct(n: number): string {
  return `${String(n).replace('.', ',')} %`;
}

// ---------------------------------------------------------------------------
// Échéances
// ---------------------------------------------------------------------------

const EVERY: Record<'1an' | '2ans' | '3ans' | '5ans', number> = { '1an': 12, '2ans': 24, '3ans': 36, '5ans': 60 };

/** Un retrait fait jusqu'à 30 jours avant l'échéance compte pour elle. */
const EARLY_DAYS = 30;

function minusDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return toIso(new Date(y, m - 1, d - days));
}

/**
 * Prochaine échéance de retrait, comptée depuis le premier versement sur le compte de retrait.
 * null si le rythme n'est pas choisi, ou si le retrait à date fixe est déjà fait.
 */
export function nextWithdrawalOn(
  answers: Pick<ProfileAnswers, 'rhythm' | 'withdrawalDate'>,
  start: string,
  lastWithdrawalOn: string | null,
): string | null {
  const done = (due: string) => lastWithdrawalOn !== null && lastWithdrawalOn >= minusDays(due, EARLY_DAYS);
  if (answers.rhythm === 'date') {
    if (!answers.withdrawalDate) return null;
    return done(answers.withdrawalDate) ? null : answers.withdrawalDate;
  }
  if (!answers.rhythm || answers.rhythm === 'inconnu') return null;
  const every = EVERY[answers.rhythm];
  for (let m = every; ; m += every) {
    const due = addMonths(start, m);
    if (!done(due)) return due;
  }
}

export function isWithdrawalDue(next: string | null, today = new Date()): boolean {
  return next !== null && next <= toIso(today);
}

/** Abattement déjà utilisé cette année civile (assurance-vie de plus de 8 ans). */
export function allowanceUsedIn(year: number, withdrawals: WithdrawalRecord[]): number {
  return withdrawals.filter((w) => w.doneOn.startsWith(String(year))).reduce((s, w) => s + w.gainPart, 0);
}

// ---------------------------------------------------------------------------
// Compte de retrait et marche à suivre
// ---------------------------------------------------------------------------

/**
 * Compte où l'on retire : l'assurance-vie (poche « retraits ») si elle est alimentée,
 * sinon le PEA (rythme de 5 ans ou plus).
 */
export function withdrawalSource<T extends { platformId: string; status: string; fundedOn: string | null }>(
  accounts: T[],
  envelopeOf: (platformId: string) => Envelope | undefined,
): T | null {
  const funded = accounts.filter((a) => a.status === 'alimente' && a.fundedOn);
  return funded.find((a) => envelopeOf(a.platformId) === 'assurance_vie') ?? funded.find((a) => envelopeOf(a.platformId) === 'pea') ?? null;
}

export function withdrawalSteps(envelope: Envelope, platformName: string, amount: string): string[] {
  if (envelope === 'pea') {
    return [
      `Dans ${platformName}, ouvre ton PEA et vends des parts de ton ETF pour environ ${amount}.`,
      'Attends que la vente soit réglée : deux jours ouvrés en général.',
      `Demande un virement de ${amount} vers ton compte courant. Ton PEA reste ouvert et tes versements programmés continuent.`,
    ];
  }
  return [
    `Connecte-toi à ton espace client ${platformName}, sur le site ou l’application.`,
    'Cherche « Rachat partiel » (parfois rangé dans « Opérations » ou « Retrait »).',
    `Indique le montant brut : ${amount}. Garde la répartition « au prorata » des supports : ta répartition reste la même.`,
    'Garde la fiscalité proposée par défaut (prélèvement forfaitaire) et vérifie le RIB du compte courant qui recevra l’argent.',
    'Signe avec le code reçu par SMS.',
    'L’argent arrive en général en quelques jours à deux semaines (l’assureur a deux mois au maximum). Tes versements programmés continuent.',
  ];
}
