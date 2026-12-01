import { Link } from 'react-router-dom';
import {
  AUTONOMY_LABELS,
  BANK_LABELS,
  DEVICE_LABELS,
  EXISTING_LABELS,
  OBJECTIVE_LABELS,
  PRECAUTION_LABELS,
  RHYTHM_LABELS,
  RISK_LABELS,
  STEPS,
  TAX_LABELS,
  formatDate,
  formatEuros,
  riskProfile,
  type ProfileAnswers,
  type StepId,
} from '../domain/profile';

function rhythmSentence(a: ProfileAnswers): string {
  if (!a.rhythm) return '—';
  const when = a.rhythm === 'date' && a.withdrawalDate ? `le ${formatDate(a.withdrawalDate)}` : RHYTHM_LABELS[a.rhythm].toLowerCase();
  const what = a.rule === 'part_gains' ? `${a.gainsShare ?? '?'} % de tes gains` : 'seulement tes gains';
  return a.rhythm === 'inconnu' ? 'Rythme pas encore décidé' : `Tu retires ${what}, ${when}`;
}

function existingSentence(a: ProfileAnswers): string {
  const items = (Object.keys(a.existing) as (keyof ProfileAnswers['existing'])[])
    .filter((k) => a.existing[k].has)
    .map((k) => {
      const opened = a.existing[k].openedOn;
      return opened ? `${EXISTING_LABELS[k]} (ouvert le ${formatDate(opened)})` : EXISTING_LABELS[k];
    });
  return items.length ? items.join(', ') : 'Aucun compte pour le moment';
}

/** Résumé du profil en langage courant, chaque ligne modifiable. */
export function ProfileSummary({ answers }: { answers: ProfileAnswers }) {
  const a = answers;
  const risk = riskProfile(a);
  const rows: { step: StepId; label: string; value: string }[] = [
    {
      step: 'objectif',
      label: 'Objectif',
      value: a.objectives.map((o) => OBJECTIVE_LABELS[o]).join(', ') || '—',
    },
    {
      step: 'precaution',
      label: 'Épargne de précaution',
      value: a.precaution ? PRECAUTION_LABELS[a.precaution] : '—',
    },
    {
      step: 'mensuel',
      label: 'Chaque mois',
      value: a.monthly ? `${formatEuros(a.monthly)} par mois` : '—',
    },
    {
      step: 'depart',
      label: 'Montant de départ',
      value: a.initial ? formatEuros(a.initial) : 'Aucun',
    },
    { step: 'retrait', label: 'Retraits', value: rhythmSentence(a) },
    {
      step: 'risque',
      label: 'Rapport au risque',
      value: risk ? RISK_LABELS[risk] : '—',
    },
    {
      step: 'existant',
      label: 'Ce que tu as déjà',
      value: existingSentence(a),
    },
    {
      step: 'fiscalite',
      label: 'Fiscalité',
      value:
        a.frenchTaxResident === false
          ? 'Non-résident fiscal en France'
          : `Résident fiscal en France, tranche ${a.taxBracket ? TAX_LABELS[a.taxBracket] : 'inconnue'}`,
    },
    {
      step: 'preferences',
      label: 'Préférences',
      value: [a.device && DEVICE_LABELS[a.device], a.bank && BANK_LABELS[a.bank], a.autonomy && AUTONOMY_LABELS[a.autonomy]]
        .filter(Boolean)
        .join(', '),
    },
  ];

  return (
    <dl className="divide-y divide-stone-800 border-y border-stone-800">
      {rows.map((r) => (
        <div key={r.step} className="flex items-start justify-between gap-3 py-3">
          <div>
            <dt className="text-[15px] text-stone-400">{r.label}</dt>
            <dd className="mt-0.5 font-bold text-stone-50">{r.value}</dd>
          </div>
          <Link
            to={`/profil/questionnaire?etape=${STEPS.indexOf(r.step)}&retour=fiche`}
            className="btn-link shrink-0"
            aria-label={`Modifier : ${r.label}`}
          >
            Modifier
          </Link>
        </div>
      ))}
    </dl>
  );
}
