/**
 * Suivi : ce qui a été versé, ce que ça vaut, ce que le Livret A aurait donné,
 * la régularité des versements, les dates clés des comptes et le bilan périodique.
 * Module pur : toutes les dates sont des chaînes AAAA-MM-JJ, lues en heure locale.
 */
import type { AccountRecord } from './accounts';
import type { Envelope, Pocket } from './allocation';
import type { CheckinRecord } from './checkin';
import { type Platform, PLATFORMS } from './platforms';

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Ajoute des mois en restant sur le dernier jour du mois si besoin (31 août + 6 mois = 28 ou 29 février). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return toIso(new Date(target.getFullYear(), target.getMonth(), Math.min(d, last)));
}

function addDays(iso: string, days: number): string {
  const d = parseIso(iso);
  d.setDate(d.getDate() + days);
  return toIso(d);
}

// ---------------------------------------------------------------------------
// Livret A / LDDS
// ---------------------------------------------------------------------------

export interface RatePeriod {
  /** Date d'entrée en vigueur. */
  from: string;
  /** Taux net annuel, en %. */
  rate: number;
}

/**
 * Taux du Livret A (et du LDDS, aligné dessus), relevés le 30 novembre 2026.
 * Révisés le 1er février et le 1er août.
 */
export const LIVRET_A = {
  rates: [
    { from: '2022-08-01', rate: 2 },
    { from: '2023-02-01', rate: 3 },
    { from: '2025-02-01', rate: 2.4 },
    { from: '2025-08-01', rate: 1.7 },
    { from: '2026-02-01', rate: 1.5 },
    { from: '2026-08-01', rate: 1.7 },
  ] as RatePeriod[],
  recordedOn: '2026-11-30',
  nextRevision: '2027-02-01',
  source: 'toutsurmesfinances.com (mis à jour le 3 novembre 2026) et BforBank (24 novembre 2026)',
};

export function rateOn(iso: string, rates: RatePeriod[] = LIVRET_A.rates): number {
  let rate = rates[0].rate;
  for (const r of rates) if (r.from <= iso) rate = r.rate;
  return rate;
}

/** Le taux affiché a peut-être changé : la date de révision suivante est passée. */
export function livretRateOutdated(today = new Date()): boolean {
  return toIso(today) >= LIVRET_A.nextRevision;
}

export interface Deposit {
  /** Date du versement. */
  on: string;
  amount: number;
}

/** Début de la quinzaine qui suit une date : le 1er ou le 16. */
function nextFortnight(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (d === 1 || d === 16) return iso;
  if (d < 16) return `${y}-${pad(m)}-16`;
  return m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`;
}

/** Début de la quinzaine en cours : le 1er ou le 16. */
function currentFortnight(iso: string): string {
  const d = Number(iso.slice(8, 10));
  return `${iso.slice(0, 8)}${d >= 16 ? '16' : '01'}`;
}

function followingFortnight(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (d === 1) return `${y}-${pad(m)}-16`;
  return m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`;
}

/**
 * Ce que les mêmes versements vaudraient aujourd'hui sur un Livret A, selon ses règles :
 * intérêts par quinzaine (un versement compte à partir du 1er ou du 16 qui suit),
 * ajoutés au capital chaque 31 décembre. Les intérêts de l'année en cours sont comptés
 * jusqu'à la dernière quinzaine terminée. Un montant négatif est un retrait : il cesse
 * de rapporter dès le début de sa quinzaine.
 */
export function livretAValue(deposits: Deposit[], today = new Date(), rates = LIVRET_A.rates): number {
  if (deposits.length === 0) return 0;
  const todayIso = toIso(today);
  const starts = deposits.map((d) => ({ from: d.amount < 0 ? currentFortnight(d.on) : nextFortnight(d.on), amount: d.amount }));
  let q = starts.reduce((min, s) => (s.from < min ? s.from : min), starts[0].from);
  let capital = 0;
  let yearInterest = 0;
  const counted = new Set<number>();
  while (true) {
    const end = followingFortnight(q);
    starts.forEach((s, i) => {
      if (!counted.has(i) && s.from <= q) {
        capital += s.amount;
        counted.add(i);
      }
    });
    if (end > todayIso) break;
    yearInterest += (capital * rateOn(q, rates)) / 100 / 24;
    if (end.endsWith('-01-01')) {
      capital += yearInterest;
      yearInterest = 0;
    }
    q = end;
  }
  // Versements pas encore entrés dans une quinzaine : ils comptent pour leur montant.
  starts.forEach((s, i) => {
    if (!counted.has(i)) capital += s.amount;
  });
  return Math.round((capital + yearInterest) * 100) / 100;
}

// ---------------------------------------------------------------------------
// Synthèse par compte
// ---------------------------------------------------------------------------

/** Un versement du point du mois est supposé fait vers le début du mois. */
function checkinDeposits(checkins: CheckinRecord[]): Deposit[] {
  return checkins.filter((c) => c.deposited > 0).map((c) => ({ on: addDays(c.month, 4), amount: c.deposited }));
}

export interface Milestone {
  on: string;
  label: string;
}

export interface AccountTracking {
  platform: Platform;
  fundedOn: string;
  /** Versement initial + versements notés au point du mois. */
  deposited: number;
  /** Total retiré. */
  withdrawn: number;
  deposits: Deposit[];
  /** Dernière valeur saisie, ou null si jamais saisie. */
  value: number | null;
  /** Mois de cette valeur. */
  valueMonth: string | null;
  /** Les mêmes versements (et retraits) sur un Livret A. */
  livretA: number;
  /** Mois écoulés depuis l'ouverture, et versements faits. */
  monthsDue: number;
  monthsDone: number;
  milestone: Milestone;
}

/** Date clé de chaque enveloppe : 5 ans pour le PEA, 8 ans pour l'assurance-vie. */
export function milestoneFor(envelope: Envelope, fundedOn: string): Milestone {
  return envelope === 'pea'
    ? {
        on: addMonths(fundedOn, 60),
        label: 'Ton PEA a 5 ans : tu peux retirer sans le fermer, et les gains ne paient plus d’impôt sur le revenu (seulement les prélèvements sociaux).',
      }
    : {
        on: addMonths(fundedOn, 96),
        label: 'Ton assurance-vie a 8 ans : chaque année, les 4 600 premiers euros de gains retirés ne paient plus d’impôt sur le revenu.',
      };
}

function monthsBetween(fromMonth: string, toMonth: string): number {
  const [fy, fm] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export function trackAccount(
  account: AccountRecord,
  checkins: CheckinRecord[],
  today = new Date(),
  withdrawals: { platformId: string; doneOn: string; amount: number }[] = [],
): AccountTracking | null {
  if (account.status !== 'alimente' || !account.fundedOn) return null;
  const platform = PLATFORMS.find((p) => p.id === account.platformId);
  if (!platform) return null;
  const own = checkins.filter((c) => c.platformId === account.platformId).sort((a, b) => a.month.localeCompare(b.month));
  const deposits = [
    ...(account.firstDeposit ? [{ on: account.fundedOn, amount: account.firstDeposit }] : []),
    ...checkinDeposits(own),
  ];
  const outs = withdrawals.filter((w) => w.platformId === account.platformId);
  const withdrawn = outs.reduce((s, w) => s + w.amount, 0);
  const withValue = own.filter((c) => c.reportedValue !== null);
  const latest = withValue.at(-1);
  const fundedMonth = `${account.fundedOn.slice(0, 7)}-01`;
  const thisMonth = `${toIso(today).slice(0, 7)}-01`;
  // Mois terminés après celui de l'ouverture (déjà couvert par le premier versement),
  // plus le mois de l'ouverture et le mois en cours s'ils sont déjà notés.
  const between = Math.max(0, monthsBetween(fundedMonth, thisMonth) - 1);
  const noted = (m: string) => own.some((c) => c.month === m);
  const extra = (noted(fundedMonth) ? 1 : 0) + (thisMonth !== fundedMonth && noted(thisMonth) ? 1 : 0);
  return {
    platform,
    fundedOn: account.fundedOn,
    deposited: deposits.reduce((s, d) => s + d.amount, 0),
    deposits,
    value: latest ? latest.reportedValue : null,
    valueMonth: latest ? latest.month : null,
    withdrawn,
    livretA: livretAValue([...deposits, ...outs.map((w) => ({ on: w.doneOn, amount: -w.amount }))], today),
    monthsDue: between + extra,
    monthsDone: own.filter((c) => c.status !== 'saute' && c.deposited > 0 && c.month >= fundedMonth).length,
    milestone: milestoneFor(platform.envelope, account.fundedOn),
  };
}

export interface TrackingSummary {
  accounts: AccountTracking[];
  deposited: number;
  withdrawn: number;
  /** Somme des dernières valeurs saisies ; null si aucune. */
  value: number | null;
  /** Versé et Livret A, limités aux comptes dont la valeur est connue, pour comparer à périmètre égal. */
  depositedWithValue: number;
  withdrawnWithValue: number;
  livretAWithValue: number;
  /** Comptes sans valeur saisie. */
  missingValue: Platform[];
  monthsDue: number;
  monthsDone: number;
}

export function summarizeTracking(
  accounts: AccountRecord[],
  checkins: CheckinRecord[],
  today = new Date(),
  withdrawals: { platformId: string; doneOn: string; amount: number }[] = [],
): TrackingSummary {
  const tracked = accounts
    .map((a) => trackAccount(a, checkins, today, withdrawals))
    .filter((t): t is AccountTracking => t !== null)
    .sort((a, b) => (a.platform.envelope === b.platform.envelope ? 0 : a.platform.envelope === 'pea' ? -1 : 1));
  const known = tracked.filter((t) => t.value !== null);
  return {
    accounts: tracked,
    deposited: tracked.reduce((s, t) => s + t.deposited, 0),
    withdrawn: tracked.reduce((s, t) => s + t.withdrawn, 0),
    value: known.length ? known.reduce((s, t) => s + (t.value ?? 0), 0) : null,
    depositedWithValue: known.reduce((s, t) => s + t.deposited, 0),
    withdrawnWithValue: known.reduce((s, t) => s + t.withdrawn, 0),
    livretAWithValue: known.reduce((s, t) => s + t.livretA, 0),
    missingValue: tracked.filter((t) => t.value === null).map((t) => t.platform),
    monthsDue: tracked.reduce((s, t) => s + t.monthsDue, 0),
    monthsDone: tracked.reduce((s, t) => s + t.monthsDone, 0),
  };
}

export type Verdict = 'devant' | 'egal' | 'derriere';

/** Comparaison au Livret A, à 1 % près considéré comme égal. */
export function verdict(summary: TrackingSummary): Verdict | null {
  if (summary.value === null || summary.livretAWithValue === 0) return null;
  const diff = summary.value - summary.livretAWithValue;
  if (Math.abs(diff) < summary.livretAWithValue * 0.01) return 'egal';
  return diff > 0 ? 'devant' : 'derriere';
}

export function verdictText(summary: TrackingSummary, today = new Date()): string | null {
  const v = verdict(summary);
  if (!v) return null;
  const firstFunded = summary.accounts.reduce((min, t) => (t.fundedOn < min ? t.fundedOn : min), summary.accounts[0].fundedOn);
  const young = monthsBetween(firstFunded.slice(0, 7) + '-01', toIso(today).slice(0, 7) + '-01') < 12;
  const patience = young ? ' Sur moins d’un an, cet écart ne dit encore presque rien : le plan se juge sur plusieurs années.' : '';
  if (v === 'devant') return `Tu fais mieux que le Livret A.${patience}`;
  if (v === 'egal') return `Tu fais à peu près comme le Livret A.${patience}`;
  return `Tu fais moins bien que le Livret A pour l’instant. C’est normal après une baisse des marchés : continuer à verser permet d’acheter moins cher.${patience}`;
}

// ---------------------------------------------------------------------------
// Répartition
// ---------------------------------------------------------------------------

export interface SplitLine {
  envelope: Envelope;
  plannedPct: number;
  actualPct: number;
}

/** Répartition réelle (selon la valeur si elle est connue partout, sinon selon les versements) comparée au plan. */
export function splitCheck(pockets: Pocket[], summary: TrackingSummary): { basis: 'valeur' | 'versements'; lines: SplitLine[] } {
  const useValue = summary.missingValue.length === 0 && summary.value !== null;
  const amountOf = (t: AccountTracking) => (useValue ? (t.value ?? 0) : Math.max(0, t.deposited - t.withdrawn));
  const total = summary.accounts.reduce((s, t) => s + amountOf(t), 0);
  const lines = pockets.map((p) => {
    const amount = summary.accounts.filter((t) => t.platform.envelope === p.envelope).reduce((s, t) => s + amountOf(t), 0);
    return { envelope: p.envelope, plannedPct: p.pct, actualPct: total > 0 ? Math.round((amount / total) * 100) : 0 };
  });
  return { basis: useValue ? 'valeur' : 'versements', lines };
}

/** Écart de plus de 10 points : on rééquilibre avec les prochains versements, sans rien vendre. */
export function rebalanceAdvice(lines: SplitLine[]): string | null {
  const behind = lines.find((l) => l.plannedPct - l.actualPct > 10);
  if (!behind) return null;
  const name = behind.envelope === 'pea' ? 'le PEA' : 'l’assurance-vie';
  return `Ta répartition s’écarte du plan (${behind.actualPct} % sur ${name} au lieu de ${behind.plannedPct} %). Pas besoin de vendre : pendant quelques mois, verse un peu plus sur ${name} et un peu moins sur l’autre, jusqu’à revenir près du plan.`;
}

// ---------------------------------------------------------------------------
// Bilan périodique
// ---------------------------------------------------------------------------

export interface ReviewRecord {
  id?: string;
  doneOn: string;
  situationChanged: boolean;
  note: string | null;
  snapshot: { deposited: number; value: number | null; livretA: number };
}

/** Un bilan fait jusqu'à 30 jours avant l'échéance compte pour cette échéance. */
const EARLY_DAYS = 30;

/** Échéances : 6, 12, 18 et 24 mois après le premier versement, puis tous les ans. */
export function reviewOffsets(): Iterable<number> {
  return {
    *[Symbol.iterator]() {
      yield* [6, 12, 18, 24];
      for (let m = 36; ; m += 12) yield m;
    },
  };
}

export function firstFundedOn(accounts: AccountRecord[]): string | null {
  const dates = accounts.filter((a) => a.status === 'alimente' && a.fundedOn).map((a) => a.fundedOn as string);
  return dates.length ? dates.sort()[0] : null;
}

export function nextReviewOn(start: string, lastReviewOn: string | null): string {
  for (const m of reviewOffsets()) {
    const due = addMonths(start, m);
    if (!lastReviewOn || lastReviewOn < addDays(due, -EARLY_DAYS)) return due;
  }
  throw new Error('unreachable');
}

export function isReviewDue(start: string | null, lastReviewOn: string | null, today = new Date()): boolean {
  return start !== null && nextReviewOn(start, lastReviewOn) <= toIso(today);
}

/** Versements faits depuis une date (exclue). */
export function depositedSince(summary: TrackingSummary, since: string | null): number {
  return summary.accounts.flatMap((t) => t.deposits).filter((d) => !since || d.on > since).reduce((s, d) => s + d.amount, 0);
}
