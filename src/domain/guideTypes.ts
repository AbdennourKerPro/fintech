import type { PlatformId } from './platforms';

export interface GuideStep {
  id: string;
  title: string;
  /** Ce qu'on va te demander et quoi répondre. */
  detail?: string;
  /** Point d'attention (option payante, piège, choix important). */
  warning?: string;
}

export interface GuideSection {
  title: string;
  steps: GuideStep[];
}

export interface Guide {
  platformId: PlatformId;
  /** Date de rédaction du guide (AAAA-MM-JJ) : les interfaces changent. */
  writtenOn: string;
  /** Où se fait l'ouverture. */
  where: string;
  /** Lien pour commencer. */
  startUrl: string;
  /** Temps pour remplir le dossier. */
  duration: string;
  /** Délai habituel de validation, en clair. */
  validationDelay: string;
  /** Au-delà de ce nombre de jours sans nouvelle, on propose d'agir. */
  validationDays: number;
  /** Que faire si la validation tarde. */
  ifLate: string;
  documents: GuideStep[];
  sections: GuideSection[];
  /**
   * Une fois le compte alimenté : premier achat et versements automatiques.
   * Les textes peuvent contenir {mensuel}, {securise} et {etf}, remplacés selon ton plan.
   */
  afterSections: GuideSection[];
  /** Comment faire le premier versement. */
  firstDeposit: string;
  sources: string[];
}

/** Cases de l'ouverture du compte (documents compris). */
export function guideStepIds(g: Guide): string[] {
  return [...g.documents.map((d) => d.id), ...g.sections.flatMap((s) => s.steps.map((x) => x.id))];
}

/** Cases du premier achat et de l'automatisation. */
export function afterStepIds(g: Guide): string[] {
  return g.afterSections.flatMap((s) => s.steps.map((x) => x.id));
}

/** Remplace {mensuel}, {securise}… dans un texte de guide. */
export function fillGuideText(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}
