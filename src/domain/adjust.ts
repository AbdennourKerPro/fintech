/**
 * Ajustement du profil : ce qui change dans le plan, et ce qu'il faut faire
 * sur chaque plateforme pour l'appliquer. Module pur.
 */
import { type AccountRecord, platformForPocket } from './accounts';
import type { Envelope, Pocket } from './allocation';
import type { Platform } from './platforms';
import { formatEuros, type ProfileAnswers } from './profile';

export interface EnvelopeChange {
  envelope: Envelope;
  before: { monthly: number; pct: number };
  after: { monthly: number; pct: number };
}

/** Avant / après, par enveloppe (PEA d'abord). */
export function envelopeChanges(before: Pocket[], after: Pocket[]): EnvelopeChange[] {
  const envelopes: Envelope[] = ['pea', 'assurance_vie'];
  return envelopes
    .map((envelope) => {
      const b = before.find((p) => p.envelope === envelope);
      const a = after.find((p) => p.envelope === envelope);
      return {
        envelope,
        before: { monthly: b?.monthly ?? 0, pct: b?.pct ?? 0 },
        after: { monthly: a?.monthly ?? 0, pct: a?.pct ?? 0 },
      };
    })
    .filter((c) => c.before.monthly > 0 || c.after.monthly > 0);
}

export type ActionKind = 'modifier' | 'arreter' | 'ouvrir' | 'continuer';

export interface PlatformAction {
  kind: ActionKind;
  platform: Platform;
  text: string;
  /** Avertissement éventuel (minimum de versement…). */
  warning?: string;
}

/** Ce qu'il faut faire sur les plateformes pour passer de l'ancien plan au nouveau. */
export function platformActions(before: Pocket[], after: Pocket[], accounts: AccountRecord[]): PlatformAction[] {
  const actions: PlatformAction[] = [];
  for (const change of envelopeChanges(before, after)) {
    const pocket = after.find((p) => p.envelope === change.envelope) ?? before.find((p) => p.envelope === change.envelope)!;
    const platform = platformForPocket(pocket, accounts);
    const account = accounts.find((a) => a.platformId === platform.id);
    const status = account?.status ?? 'a_ouvrir';
    const name = `${change.envelope === 'pea' ? 'ton PEA' : 'ton assurance-vie'} ${platform.name}`;
    const from = change.before.monthly;
    const to = change.after.monthly;
    if (from === to) continue;
    const warning =
      to > 0 && to < platform.minMonthly
        ? `${platform.name} demande au moins ${formatEuros(platform.minMonthly)} par versement programmé : verse tous les ${Math.ceil(platform.minMonthly / to)} mois, ou garde un montant plus haut sur cette enveloppe.`
        : undefined;

    if (status === 'ouvert' || status === 'alimente') {
      if (to === 0) {
        actions.push({
          kind: 'arreter',
          platform,
          text: `Sur ${name}, arrête le versement programmé de ${formatEuros(from)}. Ne retire rien : l’argent déjà placé continue de travailler.`,
        });
      } else if (from === 0) {
        actions.push({
          kind: 'modifier',
          platform,
          text: `Sur ${name}, remets en place un versement programmé de ${formatEuros(to)} par mois.`,
          warning,
        });
      } else {
        actions.push({
          kind: 'modifier',
          platform,
          text: `Sur ${name}, passe ton versement programmé de ${formatEuros(from)} à ${formatEuros(to)} par mois.`,
          warning,
        });
      }
    } else if (to > 0) {
      actions.push(
        status === 'a_ouvrir'
          ? {
              kind: 'ouvrir',
              platform,
              text: `Ouvre ${name} : le guide pas à pas t’accompagne. Versement programmé prévu : ${formatEuros(to)} par mois.`,
              warning,
            }
          : {
              kind: 'continuer',
              platform,
              text: `Continue l’ouverture de ${name}. Le versement programmé sera de ${formatEuros(to)} par mois au lieu de ${formatEuros(from)}.`,
              warning,
            },
      );
    }
  }
  return actions;
}

/** Les réponses que l'écran d'ajustement permet de changer ont-elles changé ? */
export function answersChanged(a: ProfileAnswers, b: ProfileAnswers): boolean {
  return (
    a.monthly !== b.monthly ||
    a.rhythm !== b.rhythm ||
    (a.rhythm === 'date' && a.withdrawalDate !== b.withdrawalDate) ||
    a.rule !== b.rule ||
    (a.rule === 'part_gains' && a.gainsShare !== b.gainsShare)
  );
}

export const ADJUST_REASONS = [
  { value: 'revenus_hausse', label: 'Mes revenus ont augmenté' },
  { value: 'revenus_baisse', label: 'Mes revenus ont baissé ou mes dépenses ont augmenté' },
  { value: 'projet', label: 'Un projet ou une date de retrait a changé' },
  { value: 'autre', label: 'Autre raison' },
] as const;

export type AdjustReason = (typeof ADJUST_REASONS)[number]['value'];
