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

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-stone-600 dark:text-stone-400">{label}</dt>
      <dd className={strong ? 'text-lg font-semibold' : 'font-medium'}>{value}</dd>
    </div>
  );
}

/** Les chiffres clés : versé, valeur, gain, et la même chose sur un Livret A. */
export function TrackingFigures({ summary, today = new Date() }: { summary: TrackingSummary; today?: Date }) {
  // Les retraits comptent comme de l'argent gagné ou rendu : on les rajoute des deux côtés.
  const gain = summary.value === null ? null : summary.value + summary.withdrawnWithValue - summary.depositedWithValue;
  const livretGain = summary.livretAWithValue + summary.withdrawnWithValue - summary.depositedWithValue;
  const partial = summary.value !== null && summary.missingValue.length > 0;
  const text = verdictText(summary, today);
  return (
    <section className="card space-y-3">
      <dl className="space-y-2 text-sm">
        <Row label="Total versé" value={formatEuros(summary.deposited)} strong />
        {summary.withdrawn > 0 && <Row label="Total retiré" value={formatEuros(summary.withdrawn)} />}
        {summary.value !== null && (
          <>
            <Row label={partial ? 'Valeur des comptes renseignés' : 'Valeur aujourd’hui'} value={formatEuros(summary.value)} strong />
            <Row label="Gain ou perte" value={formatGain(gain!)} />
            <Row label="Sur un Livret A, ces versements auraient rapporté" value={formatGain(livretGain)} />
          </>
        )}
      </dl>
      {summary.value === null && (
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Pour comparer au Livret A, note la valeur affichée par la plateforme lors de ton prochain point du mois.
        </p>
      )}
      {partial && (
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Valeur pas encore notée pour {summary.missingValue.map((p) => p.name).join(' et ')} : la comparaison ne porte que sur
          les autres comptes.
        </p>
      )}
      {text && <Notice level="info">{text}</Notice>}
      <p className="text-xs text-stone-500">
        Livret A et LDDS à {String(rateOn(toIso(today))).replace('.', ',')} % net, taux relevé le {formatDate(LIVRET_A.recordedOn)}{' '}
        (prochaine révision le {formatDate(LIVRET_A.nextRevision)}). Calcul par quinzaine, comme la banque.
      </p>
      {livretRateOutdated(today) && (
        <Notice level="attention">
          Le taux du Livret A a pu changer le {formatDate(LIVRET_A.nextRevision)} : la comparaison utilise encore l’ancien.
        </Notice>
      )}
    </section>
  );
}
