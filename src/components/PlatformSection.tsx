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
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(n);
}

function PlatformDetails({ platform, pocket }: { platform: Platform; pocket: Pocket }) {
  const cost = estimateCost(platform, pocket);
  const warnings = platformWarnings(platform, pocket);
  const check = verificationText(platform, VERIFICATION);
  return (
    <div className="space-y-3">
      <p className="text-body">{platform.pitch}</p>
      <div className="flex items-baseline justify-between gap-3 border-y border-line py-3">
        <span className="text-[15px] text-body">Frais la première année avec ton plan</span>
        <span className="figure shrink-0 text-xl">{formatCost(cost.total)}</span>
      </div>
      {warnings.map((w) => (
        <Notice key={w.text} level={w.level}>
          {w.text}
        </Notice>
      ))}
      <details className="group text-[15px]">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold text-accent">Détail des frais et sources</summary>
        <div className="mt-3 space-y-2 text-body">
          <ul className="space-y-1">
            {platform.fees.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          {platform.yearlyFeePct > 0 && <p>Ensuite, environ {formatCost(cost.per10k)} par an pour chaque 10 000 € placés en ETF.</p>}
          {platform.caveats.map((c) => (
            <p key={c}>{c}</p>
          ))}
          <p className={check.level === 'attention' ? 'font-bold text-amber-900' : 'text-muted'}>
            {check.text} Source : {platform.source}.
          </p>
          <a href={platform.officialUrl} target="_blank" rel="noreferrer" className="btn-link">
            Voir le site officiel
          </a>
        </div>
      </details>
    </div>
  );
}

function PocketPlatforms({ pocket }: { pocket: Pocket }) {
  const best = recommendedPlatform(pocket);
  const others = platformsFor(pocket.envelope).filter((p) => p.id !== best.id);
  const [shown, setShown] = useState(best.id);
  const platform = [best, ...others].find((p) => p.id === shown) ?? best;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {[best, ...others].map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === shown}
            onClick={() => setShown(p.id)}
            className={`min-h-11 rounded-[var(--radius-control)] px-3 py-1 text-[15px] font-semibold transition-colors hover:bg-accent-surface ${
              p.id === shown ? 'bg-accent-surface text-accent ring-1 ring-inset ring-accent' : 'text-body ring-1 ring-inset ring-outline'
            }`}
          >
            {p.name}
            {p.id === best.id && <span className="sr-only"> (conseillée)</span>}
          </button>
        ))}
      </div>
      {platform.id === best.id && best.role !== 'principal' && (
        <Notice level="info">
          Avec {pocket.monthly} € par mois sur cette poche, {best.name} convient mieux : son versement programmé démarre plus bas.
        </Notice>
      )}
      {platform.id !== best.id && <p className="text-[15px] text-muted">Alternative, si {best.name} ne te convient pas.</p>}
      <PlatformDetails platform={platform} pocket={pocket} />
    </div>
  );
}

/** Une plateforme par enveloppe, avec son coût pour ce plan. */
export function PlatformSection({ pockets }: { pockets: Pocket[] }) {
  const [envelope, setEnvelope] = useState(pockets[pockets.length - 1]?.envelope);
  const pocket = pockets.find((p) => p.envelope === envelope) ?? pockets[0];
  return (
    <section className="surface space-y-4">
      <p className="text-body">Seulement des plateformes sans frais fixes.</p>
      {pockets.length > 1 && (
        <div className="flex gap-6 border-b border-line">
          {pockets.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.envelope === envelope}
              onClick={() => setEnvelope(p.envelope)}
              className={`-mb-px min-h-11 border-b-2 pb-2 font-display text-[15px] ${
                p.envelope === envelope ? 'border-accent text-ink' : 'border-transparent text-muted'
              }`}
            >
              {ENVELOPE_LABELS[p.envelope]}
            </button>
          ))}
        </div>
      )}
      {pocket && <PocketPlatforms key={pocket.id} pocket={pocket} />}
    </section>
  );
}
