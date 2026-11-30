/**
 * Règle de départ pour répartir le montant mensuel entre deux poches :
 * - la poche « retraits » (assurance-vie), où l'on puise à chaque échéance ;
 * - la poche « long terme » (PEA), à ne pas toucher avant ses 5 ans.
 * Voir « Décisions prises » dans le document de conception.
 */
import {
  type ProfileAnswers,
  type RiskProfile,
  type WithdrawalRhythm,
  formatDate,
  formatEuros,
  riskProfile,
  yearsBetween,
} from './profile';

export type PocketId = 'retraits' | 'long_terme';
export type Envelope = 'assurance_vie' | 'pea';

export interface Pocket {
  id: PocketId;
  envelope: Envelope;
  /** Part du mensuel, en %. */
  pct: number;
  /** Montant mensuel en euros. */
  monthly: number;
  /** Part du montant de départ, en euros. */
  initial: number;
  /** Part sécurisée (fonds en euros) dans la poche, en %. 0 pour le PEA. */
  securedPct: number;
}

export type AlertLevel = 'bloquant' | 'attention' | 'info';

export interface Alert {
  level: AlertLevel;
  text: string;
}

export interface Allocation {
  monthly: number;
  initial: number;
  /** Part de la poche « retraits » proposée par la règle, avant tout réglage. */
  suggestedRetraitsPct: number;
  pockets: Pocket[];
  reasons: string[];
  alerts: Alert[];
  risk?: RiskProfile;
}

export const ENVELOPE_LABELS: Record<Envelope, string> = {
  assurance_vie: 'Assurance-vie',
  pea: 'PEA',
};

export const POCKET_LABELS: Record<PocketId, string> = {
  retraits: 'Poche « retraits »',
  long_terme: 'Poche « long terme »',
};

/** Part de la poche « retraits » selon le rythme (règle de départ du 29 novembre 2026). */
export const RULE_BY_RHYTHM: Record<Exclude<WithdrawalRhythm, 'date' | 'inconnu'>, number> = {
  '1an': 50,
  '2ans': 40,
  '3ans': 30,
  '5ans': 0,
};

/** Part de fonds en euros dans l'assurance-vie, selon le profil de risque. */
export const SECURED_BY_RISK: Record<RiskProfile, number> = {
  prudent: 50,
  equilibre: 20,
  dynamique: 0,
};

/** En dessous de ce mensuel, on ne garde qu'une seule enveloppe. */
export const SINGLE_ENVELOPE_BELOW = 50;

const PEA_LOCK_YEARS = 5;

function roundTo5(n: number): number {
  return Math.round(n / 5) * 5;
}

function addYears(iso: string, years: number): string {
  const d = new Date(iso);
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}

/** Part de la poche « retraits » suggérée, avec la raison associée. */
export function suggestedRetraitsPct(a: ProfileAnswers, today = new Date()): { pct: number; reason: string } {
  const pea = a.existing.pea;
  if (pea.has && pea.openedOn && yearsBetween(pea.openedOn, today) >= PEA_LOCK_YEARS) {
    return {
      pct: 0,
      reason:
        "Ton PEA a déjà plus de 5 ans : tu peux y retirer tes gains sans le fermer et avec moins d'impôt. Tout va donc sur le PEA.",
    };
  }

  switch (a.rhythm) {
    case '1an':
    case '2ans':
    case '3ans': {
      const pct = RULE_BY_RHYTHM[a.rhythm];
      const every = { '1an': 'tous les ans', '2ans': 'tous les 2 ans', '3ans': 'tous les 3 ans' }[a.rhythm];
      return {
        pct,
        reason: `Tu veux retirer ${every} : un PEA ne peut pas servir aux retraits avant ses 5 ans (un retrait le fermerait). On met donc ${pct} % dans une assurance-vie, où tu pourras puiser à chaque échéance.`,
      };
    }
    case '5ans':
      return {
        pct: 0,
        reason:
          'Tu retires tous les 5 ans ou plus : le PEA sera ouvert depuis 5 ans à ta première échéance. Tout peut aller sur le PEA, l’enveloppe la moins taxée.',
      };
    case 'date': {
      const years = a.withdrawalDate ? yearsBetween(today, new Date(a.withdrawalDate)) : 0;
      const pct = years >= PEA_LOCK_YEARS ? 0 : years >= 3 ? 30 : years >= 2 ? 40 : 50;
      return {
        pct,
        reason:
          pct === 0
            ? 'Ta date de retrait est dans 5 ans ou plus : le PEA pourra servir à ce retrait.'
            : `Ta date de retrait est dans moins de 5 ans : un PEA ouvert aujourd'hui ne pourra pas encore servir. On met ${pct} % dans une assurance-vie.`,
      };
    }
    case 'inconnu':
    case undefined:
      return {
        pct: 30,
        reason:
          "Tu n'as pas encore choisi de rythme de retrait : on garde 30 % disponibles en assurance-vie par prudence. Tu pourras ajuster quand tu sauras.",
      };
  }
}

/**
 * Calcule la répartition. `retraitsPctOverride` (multiple de 5, entre 0 et 100)
 * remplace la règle de départ quand l'utilisateur déplace le curseur.
 */
export function computeAllocation(
  a: ProfileAnswers,
  options: { today?: Date; retraitsPctOverride?: number } = {},
): Allocation {
  const today = options.today ?? new Date();
  const monthly = Math.max(0, Math.round(a.monthly ?? 0));
  const initial = Math.max(0, Math.round(a.initial ?? 0));
  const risk = riskProfile(a);
  const reasons: string[] = [];
  const alerts: Alert[] = [];

  const suggestion = suggestedRetraitsPct(a, today);
  reasons.push(suggestion.reason);
  let retraitsPct = suggestion.pct;

  if (monthly > 0 && monthly < SINGLE_ENVELOPE_BELOW) {
    retraitsPct = retraitsPct >= 40 ? 100 : 0;
    alerts.push({
      level: 'info',
      text: `Avec moins de ${SINGLE_ENVELOPE_BELOW} € par mois, une seule enveloppe suffit : les frais minimums par opération pèseraient trop sur deux petits versements.`,
    });
  }
  const suggestedPct = retraitsPct;

  if (options.retraitsPctOverride !== undefined) {
    retraitsPct = Math.min(100, Math.max(0, roundTo5(options.retraitsPctOverride)));
    if (retraitsPct !== suggestedPct) {
      reasons.push(`Tu as choisi ${retraitsPct} % pour la poche « retraits » au lieu des ${suggestedPct} % proposés.`);
    }
  }

  const retraitsMonthly = Math.min(monthly, roundTo5((monthly * retraitsPct) / 100));
  const retraitsInitial = Math.min(initial, roundTo5((initial * retraitsPct) / 100));
  const securedPct = risk ? SECURED_BY_RISK[risk] : SECURED_BY_RISK.equilibre;

  const pockets: Pocket[] = [];
  if (retraitsPct > 0) {
    pockets.push({
      id: 'retraits',
      envelope: 'assurance_vie',
      pct: retraitsPct,
      monthly: retraitsMonthly,
      initial: retraitsInitial,
      securedPct,
    });
  }
  if (retraitsPct < 100) {
    pockets.push({
      id: 'long_terme',
      envelope: 'pea',
      pct: 100 - retraitsPct,
      monthly: monthly - retraitsMonthly,
      initial: initial - retraitsInitial,
      securedPct: 0,
    });
  }

  if (retraitsPct > 0 && risk) {
    reasons.push(
      securedPct > 0
        ? `Ton profil est ${risk === 'prudent' ? 'prudent' : 'équilibré'} : ${securedPct} % de l'assurance-vie va sur le fonds en euros, sans risque de baisse, et le reste sur des ETF.`
        : "Ton profil est dynamique : l'assurance-vie est investie en ETF, sans fonds en euros.",
    );
  }

  const pea = a.existing.pea;
  if (retraitsPct < 100) {
    if (pea.has && pea.openedOn && yearsBetween(pea.openedOn, today) < PEA_LOCK_YEARS) {
      reasons.push(
        `Ton PEA existant aura 5 ans le ${formatDate(addYears(pea.openedOn, PEA_LOCK_YEARS))} : il pourra alors servir aux retraits, et on rééquilibrera.`,
      );
    } else if (!pea.has) {
      reasons.push(
        "Ouvre ton PEA en premier, même avec un petit versement : c'est la date du premier versement qui lance le compteur des 5 ans.",
      );
    }
  }

  if (a.frenchTaxResident === false) {
    alerts.push({
      level: 'bloquant',
      text: "Tu n'es pas résident fiscal en France : ces recommandations (PEA, assurance-vie française) ne s'appliquent pas à ta situation. Demande l'avis d'un professionnel.",
    });
  }
  if (a.precaution === 'non' || a.precaution === 'partiel') {
    alerts.push({
      level: 'attention',
      text:
        a.precaution === 'non'
          ? "Tu n'as pas encore d'épargne de précaution. Idéalement, constitue d'abord 3 à 6 mois de dépenses sur un Livret A, ou partage ton mensuel entre le livret et ce plan jusqu'à l'avoir. C'est ton choix."
          : "Ton épargne de précaution est partielle : pense à la compléter sur un Livret A en parallèle, pour ne jamais devoir vendre dans l'urgence.",
    });
  }
  if (a.confortableIfUnexpected === false && monthly > 0) {
    alerts.push({
      level: 'attention',
      text: `Tu as dit qu'une dépense imprévue t'empêcherait de verser ce montant. Envisage de commencer plus bas, par exemple ${formatEuros(roundTo5(monthly * 0.7))} par mois, et d'augmenter ensuite.`,
    });
  }
  if (a.rhythm === '1an' && retraitsPct > 0) {
    alerts.push({
      level: 'info',
      text: 'Les gains de la première année seront probablement faibles, voire négatifs. Tu pourras décaler le premier retrait le moment venu.',
    });
  }

  return { monthly, initial, suggestedRetraitsPct: suggestedPct, pockets, reasons, alerts, risk };
}
