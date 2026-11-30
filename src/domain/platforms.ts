/**
 * Catalogue des plateformes retenues (validé par l'utilisateur le 30 novembre 2026)
 * et estimation de leur coût pour un plan donné. Module pur.
 *
 * Les tarifs sont relevés à la main, avec leur date et leur source. La vérification
 * automatique (scripts/check-fees.mjs) contrôle à chaque publication qu'ils figurent
 * toujours sur la page officielle.
 */
import type { Envelope, Pocket } from './allocation';
import { formatDate } from './profile';

export type PlatformId = 'trade_republic_pea' | 'bourse_direct_pea' | 'linxea_spirit_2' | 'lucya_cardif';
export type PlatformRole = 'principal' | 'alternative';

export interface Platform {
  id: PlatformId;
  name: string;
  envelope: Envelope;
  role: PlatformRole;
  /** Pourquoi elle est retenue, en une phrase. */
  pitch: string;
  /** Tarifs clés, en langage courant. */
  fees: string[];
  /** Points d'attention permanents. */
  caveats: string[];
  /** Page d'accueil officielle de l'offre. */
  officialUrl: string;
  /** La page officielle est relue automatiquement (voir src/data/fee-checks.json). */
  autoCheck: boolean;
  /** Date du relevé manuel (AAAA-MM-JJ). */
  recordedOn: string;
  /** D'où viennent les chiffres. */
  source: string;
  /** Versement initial minimum, en euros. */
  minInitial: number;
  /** Versement programmé mensuel minimum, en euros. */
  minMonthly: number;
  /** Frais d'un ordre ou d'une opération d'achat, en euros. */
  orderFee: (amount: number) => number;
  /** Frais annuels de gestion sur la partie investie en ETF, en %. */
  yearlyFeePct: number;
  /** Rendement net du fonds en euros l'an dernier, en %, pour l'assurance-vie. */
  euroFundNetPct?: number;
}

const pct = (rate: number) => (amount: number) => (amount * rate) / 100;

export const PLATFORMS: Platform[] = [
  {
    id: 'trade_republic_pea',
    name: 'Trade Republic',
    envelope: 'pea',
    role: 'principal',
    pitch: 'Plan d’investissement ETF gratuit chaque mois, en fractions de parts, tout depuis l’application mobile.',
    fees: [
      'Tenue de compte : 0 €',
      'Plan d’investissement programmé sur ETF : 0 € par achat',
      'Ordre ponctuel : 1 € (plafonné à 0,5 % du montant sur un PEA)',
    ],
    caveats: [
      'Offre PEA récente : vérifie dans l’application que l’ETF choisi est bien éligible au plan d’investissement.',
    ],
    officialUrl: 'https://traderepublic.com/fr-fr/pea',
    autoCheck: false,
    recordedOn: '2026-11-30',
    source: 'Comparatif Gustav (sans affiliation), tarifs relevés le 18 août 2026',
    minInitial: 0,
    minMonthly: 1,
    orderFee: () => 0,
    yearlyFeePct: 0,
  },
  {
    id: 'bourse_direct_pea',
    name: 'Bourse Direct',
    envelope: 'pea',
    role: 'alternative',
    pitch: 'Courtier en ligne français, sans frais de tenue de compte, au site plus austère.',
    fees: [
      'Tenue de compte et droits de garde : 0 €',
      'Ordre jusqu’à 198 € : 0,5 % du montant ; jusqu’à 500 € : 0,99 €',
      'Montant minimum d’un ordre d’achat : 80 €',
    ],
    caveats: ['Pas de fractions de parts : chaque achat doit couvrir au moins une part entière d’ETF.'],
    officialUrl: 'https://www.boursedirect.fr/pdf/tarifs_bd.pdf',
    autoCheck: true,
    recordedOn: '2026-11-30',
    source: 'Grille tarifaire officielle applicable au 6 janvier 2026',
    minInitial: 0,
    minMonthly: 80,
    orderFee: (amount) => (amount <= 0 ? 0 : amount <= 198 ? (amount * 0.5) / 100 : amount <= 500 ? 0.99 : amount <= 1000 ? 1.9 : 2.9),
    yearlyFeePct: 0,
  },
  {
    id: 'linxea_spirit_2',
    name: 'Linxea Spirit 2',
    envelope: 'assurance_vie',
    role: 'principal',
    pitch: 'Frais parmi les plus bas, environ 200 ETF, et un fonds en euros accessible à 100 % sans ETF imposé.',
    fees: [
      'Frais sur versement, arbitrage et retrait : 0 %',
      'Frais de gestion sur les ETF : 0,50 % par an',
      'Achat ou vente d’ETF : 0,06 % du montant',
      'Fonds en euros Nouvelle Génération : 3,08 % net en 2025 (garanti à 98 %)',
    ],
    caveats: [
      'Premier versement de 500 € minimum, puis versements programmés dès 100 € par mois.',
      'Retrait en ligne instantané dès 500 € : pour de petits gains, il faudra peut-être regrouper deux échéances.',
    ],
    officialUrl: 'https://www.linxea.com/assurance-vie/linxea-spirit-2/',
    autoCheck: true,
    recordedOn: '2026-11-30',
    source: 'Page officielle Linxea, mise à jour le 17 novembre 2026',
    minInitial: 500,
    minMonthly: 100,
    orderFee: pct(0.06),
    yearlyFeePct: 0.5,
    euroFundNetPct: 3.08,
  },
  {
    id: 'lucya_cardif',
    name: 'Lucya Cardif',
    envelope: 'assurance_vie',
    role: 'alternative',
    pitch: 'Mêmes frais de gestion, versements programmés dès 50 € par mois et retraits programmables.',
    fees: [
      'Frais sur versement, arbitrage et retrait : 0 %',
      'Frais de gestion sur les ETF : 0,50 % par an',
      'Achat ou vente d’ETF : 0,10 % du montant au maximum',
      'Fonds en euros : 2,75 % net en 2025',
    ],
    caveats: ['Premier versement de 500 € minimum ; un peu plus de 50 ETF seulement.'],
    officialUrl: 'https://lucya.com/assurance-vie/lucya-cardif/',
    autoCheck: true,
    recordedOn: '2026-11-30',
    source: 'Page officielle Lucya, mise à jour le 10 novembre 2026',
    minInitial: 500,
    minMonthly: 50,
    orderFee: pct(0.1),
    yearlyFeePct: 0.5,
    euroFundNetPct: 2.75,
  },
];

export function platformsFor(envelope: Envelope): Platform[] {
  return PLATFORMS.filter((p) => p.envelope === envelope).sort((a, b) =>
    a.role === b.role ? 0 : a.role === 'principal' ? -1 : 1,
  );
}

export interface CostEstimate {
  /** Frais d'achat sur la première année, en euros. */
  orders: number;
  /** Frais de gestion sur la première année, en euros. */
  management: number;
  total: number;
  /** Frais de gestion pour 10 000 € placés en ETF, par an. */
  per10k: number;
}

/**
 * Coût estimé de la première année, hors performance des placements.
 * Pour l'assurance-vie, seule la partie ETF supporte ces frais : le rendement
 * du fonds en euros est déjà publié net de frais.
 */
export function estimateCost(platform: Platform, pocket: Pocket): CostEstimate {
  const etfShare = 1 - pocket.securedPct / 100;
  const monthlyEtf = pocket.monthly * etfShare;
  const initialEtf = pocket.initial * etfShare;
  const orders = 12 * platform.orderFee(monthlyEtf) + platform.orderFee(initialEtf);
  // Encours moyen la première année : le départ, plus en moyenne six mois et demi de versements.
  const averageEtf = initialEtf + monthlyEtf * 6.5;
  const management = (averageEtf * platform.yearlyFeePct) / 100;
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    orders: round(orders),
    management: round(management),
    total: round(orders + management),
    per10k: round((10_000 * platform.yearlyFeePct) / 100),
  };
}

export interface PlatformWarning {
  level: 'attention' | 'info';
  text: string;
}

/** Contraintes de la plateforme qui ne collent pas au plan. */
export function platformWarnings(platform: Platform, pocket: Pocket): PlatformWarning[] {
  const warnings: PlatformWarning[] = [];
  if (platform.minInitial > 0 && pocket.initial < platform.minInitial) {
    warnings.push({
      level: 'attention',
      text: `Le premier versement doit être d’au moins ${platform.minInitial} €. Prévois ${platform.minInitial} € à l’ouverture, puis les versements mensuels prendront le relais.`,
    });
  }
  if (pocket.monthly > 0 && pocket.monthly < platform.minMonthly) {
    warnings.push({
      level: 'attention',
      text: `Le versement programmé démarre à ${platform.minMonthly} € par mois, et ton plan en prévoit ${pocket.monthly} €. Tu peux verser tous les deux ou trois mois, ou choisir l’autre plateforme.`,
    });
  }
  return warnings;
}

/** Plateforme conseillée pour une poche : la principale, sauf si son minimum mensuel bloque et pas l'alternative. */
export function recommendedPlatform(pocket: Pocket): Platform {
  const [principal, ...others] = platformsFor(pocket.envelope);
  const fits = (p: Platform) => pocket.monthly === 0 || pocket.monthly >= p.minMonthly;
  if (fits(principal)) return principal;
  return others.find(fits) ?? principal;
}

export type VerificationStatus = 'ok' | 'changed' | 'unreachable';

export interface VerificationFile {
  checkedAt: string | null;
  results: Partial<Record<PlatformId, { status: VerificationStatus; missing?: string[]; error?: string }>>;
}

export interface VerificationView {
  level: 'ok' | 'attention' | 'info';
  text: string;
}

/** Phrase à afficher sous les tarifs d'une plateforme, selon la dernière vérification. */
export function verificationText(platform: Platform, file: VerificationFile): VerificationView {
  const recorded = `Tarifs relevés le ${formatDate(platform.recordedOn)}`;
  if (!platform.autoCheck) {
    return {
      level: 'info',
      text: `${recorded} sur un comparateur, le site officiel ne pouvant pas être lu automatiquement. Confirme-les dans l’application à l’ouverture.`,
    };
  }
  const result = file.results[platform.id];
  if (!file.checkedAt || !result) {
    return { level: 'info', text: `${recorded}. Pas encore vérifiés automatiquement.` };
  }
  const when = formatDate(file.checkedAt);
  switch (result.status) {
    case 'ok':
      return { level: 'ok', text: `${recorded}, vérifiés sur la page officielle le ${when}.` };
    case 'changed':
      return {
        level: 'attention',
        text: `La page officielle a changé (vérification du ${when}) : ces tarifs sont à revérifier avant d’ouvrir le compte.`,
      };
    case 'unreachable':
      return {
        level: 'info',
        text: `${recorded}. La page officielle n’a pas pu être lue automatiquement le ${when} : vérifie les tarifs avant d’ouvrir le compte.`,
      };
  }
}
