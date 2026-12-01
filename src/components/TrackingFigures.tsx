import { formatDate, formatEuros } from '../domain/profile';
import { LIVRET_A, type TrackingSummary, livretRateOutdated, rateOn, toIso, verdictText } from '../domain/tracking';
import { Notice } from './ui';

/** Montant signé, au centime près sous 100 €. */
export function formatGain(n: number): string {
  const abs = Math.round(Math.abs(n) * 100) / 100;
  const cents = abs < 100 && !Number.isInteger(abs);
  const text = new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: cents ? 2 : 0,
    minimumFractionDigits: cents ? 2 : 0,
  }).format(abs);
  return `${n < 0 ? '−' : '+'} ${text}`;
}

/** Deux barres côte à côte : ton gain et celui du Livret A, à la même échelle. */
function Duel({ mine, livret }: { mine: number; livret: number }) {
  const max = Math.max(Math.abs(mine), Math.abs(livret), 1);
  const bar = (n: number) => `${(Math.abs(n) / max) * 100}%`;
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 text-[15px] text-stone-300" aria-hidden>
      <span>Toi</span>
      <span className="h-2.5 rounded-full bg-galaxy-lavender" style={{ width: bar(mine) }} />
      <span>Livret A</span>
      <span className="h-2.5 rounded-full bg-stone-500" style={{ width: bar(livret) }} />
    </div>
  );
}

/** Les chiffres clés : valeur, versé, gain, et la même chose sur un Livret A. */
export function TrackingFigures({ summary, today = new Date() }: { summary: TrackingSummary; today?: Date }) {
  // Les retraits comptent comme de l'argent gagné ou rendu : on les rajoute des deux côtés.
  const gain = summary.value === null ? null : summary.value + summary.withdrawnWithValue - summary.depositedWithValue;
  const livretGain = summary.livretAWithValue + summary.withdrawnWithValue - summary.depositedWithValue;
  const partial = summary.value !== null && summary.missingValue.length > 0;
  const text = verdictText(summary, today);
  return (
    <section className="surface space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="text-[15px] text-stone-300">
            {summary.value === null ? 'Total versé' : partial ? 'Comptes renseignés' : 'Valeur aujourd’hui'}
          </p>
          <p className="figure break-words text-[clamp(1.6rem,7vw,2.1rem)] font-semibold leading-tight">{formatEuros(summary.value ?? summary.deposited)}</p>
        </div>
        {gain !== null && <p className="figure pb-1 text-lg">{formatGain(gain)}</p>}
      </div>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[15px] leading-snug">
        <dt className="text-stone-400">Total versé</dt>
        <dd className="text-right font-bold tabular-nums">{formatEuros(summary.deposited)}</dd>
        {summary.withdrawn > 0 && (
          <>
            <dt className="text-stone-400">Total retiré</dt>
            <dd className="text-right font-bold tabular-nums">{formatEuros(summary.withdrawn)}</dd>
          </>
        )}
        {gain !== null && (
          <>
            <dt className="text-stone-400">Sur un Livret A</dt>
            <dd className="text-right font-bold tabular-nums">{formatGain(livretGain)}</dd>
          </>
        )}
      </dl>
      {gain !== null && <Duel mine={gain} livret={livretGain} />}
      {summary.value === null && (
        <p className="text-[15px] text-stone-300">
          Note la valeur affichée par la plateforme au prochain point du mois pour te comparer au Livret A.
        </p>
      )}
      {partial && (
        <p className="text-[15px] text-stone-300">
          Valeur pas encore notée pour {summary.missingValue.map((p) => p.name).join(' et ')} : la comparaison porte sur les autres comptes.
        </p>
      )}
      {text && <p className="text-[15px] font-bold text-stone-100">{text}</p>}
      <p className="text-xs leading-snug text-stone-500">
        Livret A à {String(rateOn(toIso(today))).replace('.', ',')} % net, relevé le {formatDate(LIVRET_A.recordedOn)}, calculé par
        quinzaine.
      </p>
      {livretRateOutdated(today) && (
        <Notice level="attention">
          Le taux du Livret A a pu changer le {formatDate(LIVRET_A.nextRevision)} : la comparaison utilise encore l’ancien.
        </Notice>
      )}
    </section>
  );
}
