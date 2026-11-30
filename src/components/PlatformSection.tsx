import { useState } from 'react';
import { ENVELOPE_LABELS, type Pocket } from '../domain/allocation';
import {
  estimateCost,
  platformWarnings,
  platformsFor,
  recommendedPlatform,
  verificationText,
  type Platform,
  type VerificationFile,
} from '../domain/platforms';
import verification from '../data/fee-verification.json';
import { Notice } from './ui';

const VERIFICATION = verification as VerificationFile;

function formatCost(n: number): string {
  if (n === 0) return '0 €';
  if (n < 1) return 'moins de 1 €';
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
}

function PlatformDetails({ platform, pocket }: { platform: Platform; pocket: Pocket }) {
  const cost = estimateCost(platform, pocket);
  const warnings = platformWarnings(platform, pocket);
  const check = verificationText(platform, VERIFICATION);
  return (
    <div className="space-y-3">
      <p className="text-sm">{platform.pitch}</p>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {platform.fees.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <p className="text-sm">
        Frais estimés la première année avec ton plan : <strong>{formatCost(cost.total)}</strong>
        {platform.yearlyFeePct > 0 && (
          <span className="text-stone-600 dark:text-stone-400">
            {' '}
            (puis {formatCost(cost.per10k)} par an pour chaque 10 000 € placés en ETF)
          </span>
        )}
        .
      </p>
      {warnings.map((w) => (
        <Notice key={w.text} level={w.level}>
          {w.text}
        </Notice>
      ))}
      {platform.caveats.map((c) => (
        <p key={c} className="text-sm text-stone-600 dark:text-stone-400">
          {c}
        </p>
      ))}
      <p
        className={`text-xs ${check.level === 'attention' ? 'font-semibold text-amber-700 dark:text-amber-300' : 'text-stone-500'}`}
      >
        {check.text} Source : {platform.source}.
      </p>
      <a href={platform.officialUrl} target="_blank" rel="noreferrer" className="btn-link">
        Voir le site officiel
      </a>
    </div>
  );
}

function PocketPlatforms({ pocket }: { pocket: Pocket }) {
  const best = recommendedPlatform(pocket);
  const others = platformsFor(pocket.envelope).filter((p) => p.id !== best.id);
  const [showOther, setShowOther] = useState(false);
  return (
    <div className="card space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">
          {ENVELOPE_LABELS[pocket.envelope]} : {best.name}
        </h3>
        <span className="shrink-0 text-sm text-stone-500">{best.role === 'principal' ? 'Recommandé' : 'Mieux adapté'}</span>
      </div>
      {best.role !== 'principal' && (
        <Notice level="info">
          Avec {pocket.monthly} € par mois sur cette poche, {best.name} convient mieux : son versement programmé démarre
          plus bas.
        </Notice>
      )}
      <PlatformDetails platform={best} pocket={pocket} />
      {others.map((o) => (
        <div key={o.id} className="border-t border-stone-200 pt-3 dark:border-stone-800">
          <button type="button" className="btn-link" aria-expanded={showOther} onClick={() => setShowOther(!showOther)}>
            {showOther ? 'Masquer' : 'Voir'} l’alternative : {o.name}
          </button>
          {showOther && (
            <div className="mt-3">
              <PlatformDetails platform={o} pocket={pocket} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** Étape 2 du plan : une plateforme par enveloppe, avec son coût pour ce plan. */
export function PlatformSection({ pockets }: { pockets: Pocket[] }) {
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h2 className="text-xl font-semibold">Étape 2 : où ouvrir tes comptes</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Uniquement des plateformes sans frais fixes. Les frais estimés ne comptent pas la performance des placements.
        </p>
      </div>
      {pockets.map((p) => (
        <PocketPlatforms key={p.id} pocket={p} />
      ))}
    </section>
  );
}
