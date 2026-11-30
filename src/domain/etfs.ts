/**
 * ETF retenus pour chaque enveloppe. Données relevées sur justETF le 30 novembre 2026
 * (fiches ETF, éligibilité PEA, disponibilité en plan d'épargne Trade Republic).
 */
import type { Envelope } from './allocation';

export interface Etf {
  name: string;
  isin: string;
  /** Mnémonique en bourse (Euronext Paris). */
  ticker: string;
  /** Frais courants annuels, en %. */
  ter: number;
  why: string;
  source: string;
  recordedOn: string;
}

export const PEA_ETF: Etf = {
  name: 'iShares MSCI World Swap PEA UCITS ETF EUR (Acc)',
  isin: 'IE0002XZSHO1',
  ticker: 'WPEA',
  ter: 0.2,
  why: 'Plus de 1 200 grandes entreprises de 23 pays développés en un seul produit, éligible au PEA, parmi les moins chers (0,20 % par an), et les gains sont réinvestis automatiquement.',
  source: 'https://www.justetf.com/fr/etf-profile.html?isin=IE0002XZSHO1',
  recordedOn: '2026-11-30',
};

export const PEA_ETF_ALTERNATIVE: Etf = {
  name: 'Amundi PEA Monde (MSCI World) UCITS ETF Acc',
  isin: 'FR001400U5Q4',
  ticker: 'DCAM',
  ter: 0.2,
  why: 'Même indice, mêmes frais, émis par Amundi : à prendre si le premier n’est pas proposé en plan d’investissement.',
  source: 'https://www.justetf.com/fr/etf-profile.html?isin=FR001400U5Q4',
  recordedOn: '2026-11-30',
};

/** Pour l'assurance-vie, la liste des ETF dépend du contrat : on donne la règle de choix. */
export const AV_ETF_RULE =
  'Dans la liste des supports du contrat, cherche « MSCI World » (ou « MSCI ACWI », qui ajoute les pays émergents), en version capitalisante (« Acc » ou « C »). S’il y en a plusieurs, prends celui aux frais courants les plus bas.';

export function etfFor(envelope: Envelope): Etf | null {
  return envelope === 'pea' ? PEA_ETF : null;
}
