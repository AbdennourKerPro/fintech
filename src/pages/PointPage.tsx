import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { LinkRow } from '../components/Rows';
import { ErrorBox, EuroInput, Loading, Notice } from '../components/ui';
import { platformById } from '../domain/accounts';
import { ENVELOPE_LABELS } from '../domain/allocation';
import {
  CHECKIN_LABELS,
  type CheckinRecord,
  type CheckinStatus,
  type PlannedDeposit,
  checkinAdvice,
  formatMonth,
  monthContext,
  monthKey,
  plannedDeposits,
  summarize,
} from '../domain/checkin';
import { formatDate, formatEuros } from '../domain/profile';
import { firstFundedOn, isReviewDue } from '../domain/tracking';
import { isWithdrawalDue, nextWithdrawalOn, withdrawalSource } from '../domain/withdrawals';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

const STATUSES = Object.keys(CHECKIN_LABELS) as CheckinStatus[];

/** Choix du statut en pastilles côte à côte, plus compact qu'une liste. */
function StatusPills({ name, value, onChange }: { name: string; value?: CheckinStatus; onChange: (s: CheckinStatus) => void }) {
  const groupId = useId();
  return (
    <div role="radiogroup" aria-label={name} className="grid grid-cols-3 gap-1.5 sm:gap-2">
      {STATUSES.map((status) => (
        <label key={status} className="cursor-pointer">
          <input
            type="radio"
            name={groupId}
            value={status}
            checked={value === status}
            onChange={() => onChange(status)}
            className="peer sr-only"
          />
          <span className="status-choice">{CHECKIN_LABELS[status]}</span>
        </label>
      ))}
    </div>
  );
}

function CheckinBlock({
  item,
  month,
  existing,
  onSaved,
}: {
  item: PlannedDeposit;
  month: string;
  existing: CheckinRecord | undefined;
  onSaved: (c: CheckinRecord) => void;
}) {
  const repo = useRepo();
  const [editing, setEditing] = useState(!existing);
  const [status, setStatus] = useState<CheckinStatus | undefined>(existing?.status);
  const [deposited, setDeposited] = useState<number | undefined>(existing?.deposited ?? item.planned);
  const [value, setValue] = useState<number | undefined>(existing?.reportedValue ?? undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = (
    <>
      {ENVELOPE_LABELS[item.platform.envelope]} <span className="font-normal text-muted">chez {item.platform.name}</span>
    </>
  );

  async function save() {
    if (!status) return setError('Choisis comment s’est passé ce versement.');
    const record: CheckinRecord = {
      month,
      platformId: item.platform.id,
      planned: item.planned,
      status,
      deposited: status === 'saute' ? 0 : (deposited ?? 0),
      reportedValue: value ?? null,
    };
    setSaving(true);
    setError(null);
    try {
      await repo.saveCheckin(record);
      onSaved(record);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  }

  if (existing && !editing) {
    const advice = checkinAdvice(existing);
    return (
      <li className="surface space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-bold">{title}</h2>
          <button type="button" className="btn-link shrink-0" onClick={() => setEditing(true)}>
            Modifier
          </button>
        </div>
        <p className="text-[15px] text-body">
          <span className="font-bold text-ink">{CHECKIN_LABELS[existing.status]}</span> : {formatEuros(existing.deposited)} versés sur{' '}
          {formatEuros(existing.planned)} prévus
          {existing.reportedValue !== null && `, valeur affichée ${formatEuros(existing.reportedValue)}`}.
        </p>
        {advice && <Notice level={existing.status === 'probleme' ? 'attention' : 'info'}>{advice}</Notice>}
      </li>
    );
  }

  return (
    <li className="surface space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-bold">{title}</h2>
        <span className="figure shrink-0">{formatEuros(item.planned)}</span>
      </div>
      <StatusPills name={`Versement ${item.platform.name}`} value={status} onChange={setStatus} />
      <div className="grid gap-3 min-[400px]:grid-cols-2">
        {status !== 'saute' && (
          <EuroInput label="Montant versé" value={deposited} onChange={setDeposited} placeholder={String(item.planned)} />
        )}
        <EuroInput label="Valeur affichée" value={value} onChange={setValue} placeholder="Facultatif" />
      </div>
      {error && <Notice level="bloquant">{error}</Notice>}
      <button type="button" className="btn-primary" disabled={saving} onClick={() => void save()}>
        {saving ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </li>
  );
}

export function PointPage() {
  const repo = useRepo();
  const month = monthKey();
  const state = useAsync(
    async () => ({
      profile: await repo.getProfile(),
      plan: await repo.getLatestPlan(),
      accounts: await repo.listAccounts(),
      checkins: await repo.listCheckins(month),
      reviews: await repo.listReviews(),
      withdrawals: await repo.listWithdrawals(),
    }),
    [repo, month],
  );
  const [checkins, setCheckins] = useState<CheckinRecord[]>([]);
  useEffect(() => {
    if (state.data) setCheckins(state.data.checkins);
  }, [state.data]);

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { profile, plan, accounts, reviews, withdrawals } = state.data!;

  if (!plan) {
    return (
      <div className="space-y-4">
        <h1>Ce mois</h1>
        <p className="text-body">Le point du mois commence une fois ta répartition validée.</p>
        <Link to="/plan" className="btn-primary">
          Voir mon plan
        </Link>
      </div>
    );
  }

  const planned = plannedDeposits(plan.allocation.pockets, accounts);
  const summary = summarize(planned, checkins);
  const source = withdrawalSource(accounts, (id) => platformById(id)?.envelope);
  const nextOut =
    profile && source?.fundedOn
      ? nextWithdrawalOn(
          profile.answers,
          source.fundedOn,
          withdrawals.filter((w) => w.platformId === source.platformId).at(-1)?.doneOn ?? null,
        )
      : null;
  const reviewDue = isReviewDue(firstFundedOn(accounts), reviews[0]?.doneOn ?? null);
  const monthName = formatMonth(month);

  return (
    <div>
      <h1>Ce mois</h1>
      <p className="mb-6 mt-2 text-muted">
        {monthName.charAt(0).toUpperCase() + monthName.slice(1)}
        {planned.length > 0 &&
          `, ${summary.done} versement${summary.done > 1 ? 's' : ''} noté${summary.done > 1 ? 's' : ''} sur ${summary.total}`}
      </p>

      {(isWithdrawalDue(nextOut) || reviewDue) && (
        <ul className="mb-5 border-t border-line">
          {isWithdrawalDue(nextOut) && (
            <li>
              <LinkRow to="/retrait" title="Faire ton retrait" detail={`Échéance du ${formatDate(nextOut!)}`} urgent />
            </li>
          )}
          {reviewDue && (
            <li>
              <LinkRow to="/bilan" title="Faire ton bilan" detail="10 minutes pour vérifier que le plan te va" urgent />
            </li>
          )}
        </ul>
      )}

      {planned.length === 0 ? (
        <div className="space-y-4">
          <p className="text-body">Le point du mois commence une fois un compte ouvert et alimenté.</p>
          <Link to="/comptes" className="btn-primary">
            Mes comptes
          </Link>
        </div>
      ) : (
        <>
          <ul className="space-y-4">
            {planned.map((item) => (
              <CheckinBlock
                key={item.platform.id}
                item={item}
                month={month}
                existing={checkins.find((c) => c.platformId === item.platform.id)}
                onSaved={(c) => setCheckins((cs) => [...cs.filter((x) => x.platformId !== c.platformId), c])}
              />
            ))}
          </ul>
          {summary.done === summary.total ? (
            <p className="mt-4 text-[15px] text-body">
              Point terminé : {formatEuros(summary.deposited)} versés sur {formatEuros(summary.planned)} prévus.{' '}
              <Link to="/suivi" className="btn-link">
                Voir mon suivi
              </Link>
            </p>
          ) : (
            <p className="mt-4 text-[15px] italic text-muted">{monthContext(month)}</p>
          )}
        </>
      )}
    </div>
  );
}
