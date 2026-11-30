import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorBox, EuroInput, Loading, Notice } from '../components/ui';
import {
  type AccountRecord,
  daysWaiting,
  emptyAccount,
  firstDepositAdvice,
  markFunded,
  markOpened,
  markSubmitted,
  platformById,
  stepBack,
  toggleStep,
} from '../domain/accounts';
import { ENVELOPE_LABELS } from '../domain/allocation';
import { type GuideStep, fillGuideText } from '../domain/guideTypes';
import { GUIDES } from '../domain/guides';
import { formatDate, formatEuros } from '../domain/profile';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';
import { StatusBadge } from './AccountsPage';

const today = () => new Date().toISOString().slice(0, 10);

function addYears(iso: string, years: number): string {
  const d = new Date(iso);
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
}

function Checklist({
  steps,
  done,
  onToggle,
  disabled,
  vars = {},
}: {
  steps: GuideStep[];
  done: string[];
  onToggle: (id: string) => void;
  disabled: boolean;
  vars?: Record<string, string>;
}) {
  const fill = (t: string) => fillGuideText(t, vars);
  return (
    <ul className="space-y-3">
      {steps.map((s) => {
        const checked = done.includes(s.id);
        return (
          <li key={s.id}>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 shrink-0 accent-brand-700"
                checked={checked}
                disabled={disabled}
                onChange={() => onToggle(s.id)}
              />
              <span className="space-y-1">
                <span className={`block font-medium ${checked ? 'text-stone-500 line-through' : ''}`}>{fill(s.title)}</span>
                {s.detail && <span className="block text-sm text-stone-600 dark:text-stone-400">{fill(s.detail)}</span>}
                {s.warning && (
                  <span className="block text-sm font-medium text-amber-700 dark:text-amber-300">⚠ {fill(s.warning)}</span>
                )}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

export function GuidePage() {
  const { platformId = '' } = useParams();
  const repo = useRepo();
  const platform = platformById(platformId);
  const state = useAsync(async () => ({ plan: await repo.getLatestPlan(), accounts: await repo.listAccounts() }), [repo]);
  const [account, setAccount] = useState<AccountRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(today());
  const [amount, setAmount] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (state.data && platform) {
      setAccount(state.data.accounts.find((a) => a.platformId === platform.id) ?? emptyAccount(platform.id));
    }
  }, [state.data, platform]);

  if (!platform) {
    return (
      <div className="card mt-4 space-y-3">
        <p>Ce guide n'existe pas.</p>
        <Link to="/comptes" className="btn-link">
          Retour à mes comptes
        </Link>
      </div>
    );
  }
  if (state.loading || !account) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;

  const guide = GUIDES[platform.id];
  const pocket = state.data?.plan?.allocation.pockets.find((p) => p.envelope === platform.envelope);
  const advice = pocket ? firstDepositAdvice(platform, pocket) : platform.minInitial;
  const waiting = daysWaiting(account);
  const fillingIn = account.status === 'a_ouvrir' || account.status === 'en_cours';
  const vars = {
    mensuel: formatEuros(pocket?.monthly ?? 0),
    securise: `${pocket?.securedPct ?? 0} %`,
  };

  async function save(next: AccountRecord) {
    const previous = account;
    setAccount(next);
    setSaving(true);
    setError(null);
    try {
      await repo.saveAccount(next);
    } catch (e) {
      setAccount(previous);
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 pt-2">
      <section className="space-y-2">
        <Link to="/comptes" className="btn-link">
          ← Mes comptes
        </Link>
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-2xl font-semibold">
            {ENVELOPE_LABELS[platform.envelope]} chez {platform.name}
          </h1>
          <StatusBadge status={account.status} />
        </div>
        <p className="text-stone-600 dark:text-stone-400">
          {guide.where} Compte {guide.duration} pour remplir le dossier. {guide.validationDelay}
        </p>
        <a href={guide.startUrl} target="_blank" rel="noreferrer" className="btn-primary">
          Ouvrir {platform.name}
        </a>
      </section>

      {error && <Notice level="bloquant">{error}</Notice>}

      <section className="card space-y-3">
        <h2 className="font-semibold">Prépare ces documents</h2>
        <Checklist steps={guide.documents} done={account.doneSteps} disabled={saving} onToggle={(id) => void save(toggleStep(account, id))} />
      </section>

      {guide.sections.map((section) => (
        <section key={section.title} className="card space-y-3">
          <h2 className="font-semibold">{section.title}</h2>
          <Checklist steps={section.steps} done={account.doneSteps} disabled={saving} onToggle={(id) => void save(toggleStep(account, id))} />
        </section>
      ))}

      <section className="card space-y-3">
        <h2 className="font-semibold">Où en es-tu ?</h2>

        {fillingIn && (
          <>
            <p className="text-sm">Quand tu as validé ton dossier sur {platform.name}, dis-le ici : on suivra le délai de validation.</p>
            <button type="button" className="btn-primary" disabled={saving} onClick={() => void save(markSubmitted(account))}>
              J'ai envoyé mon dossier
            </button>
          </>
        )}

        {account.status === 'en_attente' && (
          <>
            <p className="text-sm">
              Dossier envoyé {account.submittedAt ? `le ${formatDate(account.submittedAt)}` : ''}. {guide.validationDelay}
            </p>
            {waiting !== null && waiting > guide.validationDays && (
              <Notice level="attention">
                Sans nouvelle depuis {waiting} jours. {guide.ifLate}
              </Notice>
            )}
            <label className="block space-y-1">
              <span className="text-sm">Date de l'e-mail de confirmation</span>
              <input type="date" className="input" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
            </label>
            <button type="button" className="btn-primary" disabled={saving || !date} onClick={() => void save(markOpened(account, date))}>
              Mon compte est validé
            </button>
          </>
        )}

        {account.status === 'ouvert' && (
          <>
            <p className="text-sm">
              Premier versement conseillé : <strong>{formatEuros(advice)}</strong>. {guide.firstDeposit}
            </p>
            <EuroInput label="Montant versé" value={amount} onChange={setAmount} placeholder={String(advice)} />
            <label className="block space-y-1">
              <span className="text-sm">Date du versement</span>
              <input type="date" className="input" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
            </label>
            <button
              type="button"
              className="btn-primary"
              disabled={saving || !amount || amount <= 0 || !date}
              onClick={() => void save(markFunded(account, date, amount!))}
            >
              Premier versement fait
            </button>
          </>
        )}

        {account.status === 'alimente' && account.fundedOn && (
          <Notice level="info">
            Premier versement de {formatEuros(account.firstDeposit ?? 0)} le {formatDate(account.fundedOn)}.
            {platform.envelope === 'pea' && ` Ton PEA aura 5 ans le ${formatDate(addYears(account.fundedOn, 5))}.`}
            {' '}Il reste ton premier achat et les versements automatiques, juste en dessous.
          </Notice>
        )}

        {account.status !== 'a_ouvrir' && account.status !== 'en_cours' && (
          <button type="button" className="btn-link" disabled={saving} onClick={() => void save(stepBack(account))}>
            Annuler la dernière étape
          </button>
        )}
      </section>

      {account.status === 'alimente' &&
        guide.afterSections.map((section) => (
          <section key={section.title} className="card space-y-3">
            <h2 className="font-semibold">{section.title}</h2>
            <Checklist
              steps={section.steps}
              done={account.doneSteps}
              disabled={saving}
              vars={vars}
              onToggle={(id) => void save(toggleStep(account, id))}
            />
          </section>
        ))}

      {account.status === 'alimente' && (
        <Link to="/point" className="btn-secondary">
          Aller au point du mois
        </Link>
      )}

      <p className="text-xs text-stone-500">
        Guide rédigé le {formatDate(guide.writtenOn)} à partir des informations publiques de {platform.name}. Les écrans
        peuvent avoir changé depuis : en cas de doute, suis ce que la plateforme affiche. Sources :{' '}
        {guide.sources.map((s, i) => (
          <span key={s}>
            {i > 0 && ', '}
            <a href={s} target="_blank" rel="noreferrer" className="underline">
              {new URL(s).hostname.replace(/^www\./, '')}
            </a>
          </span>
        ))}
        .
      </p>
    </div>
  );
}
