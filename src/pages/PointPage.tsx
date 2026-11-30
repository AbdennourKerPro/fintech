import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChoiceList, ErrorBox, EuroInput, Loading, Notice } from '../components/ui';
import { ENVELOPE_LABELS } from '../domain/allocation';
import {
  CHECKIN_LABELS,
  type CheckinRecord,
  type CheckinStatus,
  type PlannedDeposit,
  type Settings,
  checkinAdvice,
  formatMonth,
  monthContext,
  monthKey,
  nextReminder,
  plannedDeposits,
  summarize,
} from '../domain/checkin';
import { formatDate, formatEuros } from '../domain/profile';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

const STATUS_OPTIONS = (Object.keys(CHECKIN_LABELS) as CheckinStatus[]).map((value) => ({
  value,
  label: CHECKIN_LABELS[value],
}));

function CheckinCard({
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
  const label = `${ENVELOPE_LABELS[item.platform.envelope]} chez ${item.platform.name}`;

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
      <div className="card space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold">{label}</h2>
          <span className="shrink-0 text-sm text-stone-500">{CHECKIN_LABELS[existing.status]}</span>
        </div>
        <p className="text-sm">
          {formatEuros(existing.deposited)} versés sur {formatEuros(existing.planned)} prévus
          {existing.reportedValue !== null && ` · valeur affichée : ${formatEuros(existing.reportedValue)}`}.
        </p>
        {advice && <Notice level={existing.status === 'probleme' ? 'attention' : 'info'}>{advice}</Notice>}
        <button type="button" className="btn-link" onClick={() => setEditing(true)}>
          Modifier
        </button>
      </div>
    );
  }

  return (
    <div className="card space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold">{label}</h2>
        <span className="shrink-0 text-sm text-stone-500">{formatEuros(item.planned)} prévus</span>
      </div>
      <ChoiceList name={`Versement ${item.platform.name}`} options={STATUS_OPTIONS} value={status} onChange={setStatus} />
      {status && status !== 'saute' && (
        <EuroInput
          label="Montant réellement déposé (versement en plus compris)"
          value={deposited}
          onChange={setDeposited}
          placeholder={String(item.planned)}
        />
      )}
      <EuroInput
        label="Valeur affichée par la plateforme (facultatif)"
        value={value}
        onChange={setValue}
        placeholder="Par exemple 1 250"
      />
      {error && <Notice level="bloquant">{error}</Notice>}
      <button type="button" className="btn-primary" disabled={saving} onClick={() => void save()}>
        {saving ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </div>
  );
}

function SettingsCard({ initial }: { initial: Settings }) {
  const repo = useRepo();
  const [settings, setSettings] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setSettings(initial), [initial]);

  async function update(next: Settings) {
    setSettings(next);
    setSaved(false);
    setError(null);
    try {
      await repo.saveSettings(next);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    }
  }

  return (
    <section className="card space-y-3">
      <h2 className="font-semibold">Ton rappel</h2>
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          className="h-5 w-5 accent-brand-700"
          checked={settings.emailEnabled}
          onChange={(e) => void update({ ...settings, emailEnabled: e.target.checked })}
        />
        <span>M'envoyer un e-mail pour le point du mois</span>
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">Jour du mois</span>
        <select
          className="input"
          value={settings.reminderDay}
          onChange={(e) => void update({ ...settings, reminderDay: Number(e.target.value) })}
        >
          {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              Le {d}
            </option>
          ))}
        </select>
      </label>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        {settings.emailEnabled
          ? `Prochain rappel le ${formatDate(nextReminder(settings).toISOString())}, vers 8 h. Choisis un jour qui suit tes prélèvements automatiques.`
          : 'Pas d’e-mail : pense à revenir ici chaque mois.'}
        {saved && ' Enregistré.'}
      </p>
      {error && <Notice level="bloquant">{error}</Notice>}
    </section>
  );
}

export function PointPage() {
  const repo = useRepo();
  const month = monthKey();
  const state = useAsync(
    async () => ({
      plan: await repo.getLatestPlan(),
      accounts: await repo.listAccounts(),
      settings: await repo.getSettings(),
      checkins: await repo.listCheckins(month),
    }),
    [repo, month],
  );
  const [checkins, setCheckins] = useState<CheckinRecord[]>([]);
  useEffect(() => {
    if (state.data) setCheckins(state.data.checkins);
  }, [state.data]);

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { plan, accounts, settings } = state.data!;

  if (!plan) {
    return (
      <div className="card mt-4 space-y-3">
        <h1 className="text-xl font-semibold">Point du mois</h1>
        <p>Valide d'abord ton plan.</p>
        <Link to="/plan" className="btn-primary">
          Voir mon plan
        </Link>
      </div>
    );
  }

  const planned = plannedDeposits(plan.allocation.pockets, accounts);
  const summary = summarize(planned, checkins);

  return (
    <div className="space-y-6 pt-2">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold">Point du mois</h1>
        <p className="text-stone-600 dark:text-stone-400">
          {formatMonth(month)} · {summary.done} versement{summary.done > 1 ? 's' : ''} noté{summary.done > 1 ? 's' : ''} sur{' '}
          {summary.total}
        </p>
      </section>

      {planned.length === 0 ? (
        <div className="card space-y-3">
          <p>Le point du mois commence une fois un compte ouvert et alimenté.</p>
          <Link to="/comptes" className="btn-primary">
            Mes comptes
          </Link>
        </div>
      ) : (
        <>
          <Notice level="info">{monthContext(month)}</Notice>
          {planned.map((item) => (
            <CheckinCard
              key={item.platform.id}
              item={item}
              month={month}
              existing={checkins.find((c) => c.platformId === item.platform.id)}
              onSaved={(c) => setCheckins((cs) => [...cs.filter((x) => x.platformId !== c.platformId), c])}
            />
          ))}
          {summary.done === summary.total && (
            <p className="text-sm text-stone-600 dark:text-stone-400">
              Point terminé : {formatEuros(summary.deposited)} versés ce mois-ci sur {formatEuros(summary.planned)} prévus. Rendez-vous
              le mois prochain !{' '}
              <Link to="/suivi" className="btn-link">
                Voir mon suivi
              </Link>
            </p>
          )}
        </>
      )}

      <SettingsCard initial={settings} />
    </div>
  );
}
