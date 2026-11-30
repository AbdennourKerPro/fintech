import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatGain } from '../components/TrackingFigures';
import { ErrorBox, EuroInput, Loading, Notice } from '../components/ui';
import { platformById } from '../domain/accounts';
import { ENVELOPE_LABELS } from '../domain/allocation';
import { formatDate, formatEuros } from '../domain/profile';
import { toIso, trackAccount } from '../domain/tracking';
import {
  TAX,
  type WithdrawalRecord,
  allowanceUsedIn,
  estimateTax,
  fullYears,
  isWithdrawalDue,
  latentGains,
  netPremiums,
  nextWithdrawalOn,
  proposedAmount,
  withdrawalSource,
  withdrawalSteps,
} from '../domain/withdrawals';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-stone-600 dark:text-stone-400">{label}</dt>
      <dd className={strong ? 'text-lg font-semibold' : 'font-medium'}>{value}</dd>
    </div>
  );
}

const cents = (n: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);

export function RetraitPage() {
  const repo = useRepo();
  const state = useAsync(
    async () => ({
      profile: await repo.getProfile(),
      accounts: await repo.listAccounts(),
      checkins: await repo.listAllCheckins(),
      withdrawals: await repo.listWithdrawals(),
    }),
    [repo],
  );
  const [value, setValue] = useState<number | undefined>();
  const [amount, setAmount] = useState<number | undefined>();
  const [doneOn, setDoneOn] = useState(toIso(new Date()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<WithdrawalRecord | null>(null);

  const data = state.data;
  const source = data ? withdrawalSource(data.accounts, (id) => platformById(id)?.envelope) : null;
  const tracking = data && source ? trackAccount(source, data.checkins, new Date(), data.withdrawals) : null;
  const own = data && source ? data.withdrawals.filter((w) => w.platformId === source.platformId) : [];
  const premiums = tracking ? netPremiums(tracking.deposited, own) : 0;

  // Valeur pré-remplie une fois avec la dernière notée au point du mois.
  const [prefilled, setPrefilled] = useState(false);
  useEffect(() => {
    if (!prefilled && tracking) {
      setPrefilled(true);
      if (tracking.value !== null) setValue(tracking.value);
    }
  }, [prefilled, tracking]);

  const gains = value === undefined ? 0 : latentGains(value, premiums);
  const proposal = data?.profile ? proposedAmount(gains, data.profile.answers) : 0;
  useEffect(() => {
    setAmount(proposal > 0 ? proposal : undefined);
  }, [proposal]);

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { profile } = data!;

  if (!profile || !source || !tracking) {
    return (
      <div className="card mt-4 space-y-3">
        <h1 className="text-xl font-semibold">Mon retrait</h1>
        <p>Les retraits se préparent ici une fois ton compte de retrait ouvert et alimenté.</p>
        <Link to="/comptes" className="btn-primary">
          Mes comptes
        </Link>
      </div>
    );
  }

  const platform = tracking.platform;
  const answers = profile.answers;
  const lastOn = own.at(-1)?.doneOn ?? null;
  const next = nextWithdrawalOn(answers, tracking.fundedOn, lastOn);
  const due = isWithdrawalDue(next);

  if (saved) {
    const after = nextWithdrawalOn(answers, tracking.fundedOn, saved.doneOn);
    return (
      <div className="card mt-4 space-y-3">
        <h1 className="text-xl font-semibold">Retrait noté</h1>
        <p>
          {formatEuros(saved.amount)} demandés le {formatDate(saved.doneOn)}, dont {cents(saved.gainPart)} de gains. Le reste de
          ton argent continue de travailler.
        </p>
        <p>{after ? `Prochain retrait prévu le ${formatDate(after)}.` : 'Aucun autre retrait prévu.'}</p>
        <Link to="/suivi" className="btn-primary">
          Voir mon suivi
        </Link>
      </div>
    );
  }

  const today = toIso(new Date());
  const age = fullYears(tracking.fundedOn, today);
  const tax =
    amount && value ? estimateTax(platform.envelope, age, amount, value, premiums, allowanceUsedIn(Number(today.slice(0, 4)), own)) : null;
  const steps = amount ? withdrawalSteps(platform.envelope, platform.name, formatEuros(amount)) : [];

  async function save() {
    if (!amount || !value || !tax) return;
    const record: WithdrawalRecord = { platformId: platform.id, doneOn, amount, valueBefore: value, gainPart: tax.gainPart };
    setSaving(true);
    setError(null);
    try {
      await repo.saveWithdrawal(record);
      setSaved(record);
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pt-2">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold">Mon retrait</h1>
        <p className="text-stone-600 dark:text-stone-400">
          {ENVELOPE_LABELS[platform.envelope]} chez {platform.name}, ouvert depuis le {formatDate(tracking.fundedOn)}.
        </p>
      </section>

      {next === null ? (
        <Notice level="info">
          {answers.rhythm === 'date'
            ? 'Ton retrait à date fixe est fait. Tu peux en préparer un autre ici si besoin.'
            : 'Tu n’as pas choisi de rythme de retrait. Tu peux le faire dans ton profil, ou préparer un retrait ponctuel ici.'}
        </Notice>
      ) : due ? (
        <Notice level="attention">C’est le moment de ton retrait (échéance du {formatDate(next)}).</Notice>
      ) : (
        <Notice level="info">
          Prochain retrait prévu le <strong>{formatDate(next)}</strong>. Rien à faire d’ici là : tu peux juste regarder ce que ça
          donnerait aujourd’hui.
        </Notice>
      )}

      <section className="card space-y-3">
        <h2 className="font-semibold">1. Combien retirer</h2>
        <EuroInput
          label={`Valeur affichée aujourd’hui par ${platform.name}`}
          value={value}
          onChange={setValue}
          placeholder="Par exemple 2 350"
        />
        {value !== undefined && (
          <dl className="space-y-2 text-sm">
            <Line label="Versements encore sur le compte" value={formatEuros(premiums)} />
            <Line label="Gains" value={formatGain(value - premiums)} />
          </dl>
        )}
        {value !== undefined && gains <= 0 && (
          <Notice level="info">
            Pas de gains à retirer pour l’instant : on ne touche pas au capital. Laisse passer quelques mois et reviens ici, ton
            plan continue normalement.
          </Notice>
        )}
        {gains > 0 && (
          <>
            <p className="text-sm">
              Selon ta règle ({answers.rule === 'part_gains' ? `${answers.gainsShare ?? 50} % des gains` : 'tous les gains'}), tu peux
              retirer <strong>{formatEuros(proposal)}</strong>.
            </p>
            <EuroInput label="Montant que tu retires" value={amount} onChange={setAmount} placeholder={String(proposal)} />
            {amount !== undefined && amount > 0 && amount < 100 && amount <= gains && (
              <Notice level="info">
                Petit montant : tu peux aussi le laisser travailler et retirer davantage à la prochaine échéance. Certains contrats
                imposent un minimum par retrait : la plateforme te le dira.
              </Notice>
            )}
            {amount !== undefined && amount > gains && (
              <Notice level="attention">Au-delà de {formatEuros(Math.floor(gains))}, tu retirerais aussi du capital.</Notice>
            )}
          </>
        )}
      </section>

      {tax && gains > 0 && (
        <section className="card space-y-3">
          <h2 className="font-semibold">2. Ce que tu recevras</h2>
          {tax.blocked ? (
            <Notice level="bloquant">{tax.blocked}</Notice>
          ) : (
            <>
              <dl className="space-y-2 text-sm">
                <Line label="Montant demandé" value={formatEuros(amount!)} />
                <Line label="dont gains (seuls imposés)" value={cents(tax.gainPart)} />
                <Line label="Prélèvements sociaux" value={`− ${cents(tax.social)}`} />
                <Line label="Impôt sur le revenu" value={`− ${cents(tax.incomeTax)}`} />
                <Line label="Tu reçois environ" value={cents(tax.net)} strong />
              </dl>
              <ul className="list-disc space-y-1 pl-5 text-sm text-stone-600 dark:text-stone-400">
                {tax.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
              <p className="text-xs text-stone-500">
                Estimation selon les règles relevées le {formatDate(TAX.recordedOn)} ({TAX.sources}).
              </p>
            </>
          )}
        </section>
      )}

      {tax && gains > 0 && !tax.blocked && (
        <section className="card space-y-3">
          <h2 className="font-semibold">3. Sur {platform.name}</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            {steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <label className="block space-y-1">
            <span className="text-sm font-medium">Date de ta demande</span>
            <input className="input" type="date" value={doneOn} max={today} onChange={(e) => setDoneOn(e.target.value)} />
          </label>
          {error && <Notice level="bloquant">{error}</Notice>}
          <button type="button" className="btn-primary" disabled={saving} onClick={() => void save()}>
            {saving ? 'Enregistrement…' : 'J’ai fait la demande'}
          </button>
        </section>
      )}

      {own.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Tes retraits</h2>
          <ul className="card space-y-1 text-sm">
            {[...own].reverse().map((w) => (
              <li key={w.id ?? w.doneOn}>
                <strong>{formatDate(w.doneOn)}</strong> : {formatEuros(w.amount)}, dont {cents(w.gainPart)} de gains
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
