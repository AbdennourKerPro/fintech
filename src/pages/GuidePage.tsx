import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { scrollContentToTop } from '../lib/contentScroll';
import { StepFooter, StepNav } from '../components/AppShell';
import { BackLink } from '../components/Rows';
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
              <input type="checkbox" className="check mt-0.5" checked={checked} disabled={disabled} onChange={() => onToggle(s.id)} />
              <span className="space-y-1">
                <span className={`block font-bold ${checked ? 'text-muted line-through' : 'text-ink'}`}>{fill(s.title)}</span>
                {s.detail && <span className="block text-[15px] text-muted">{fill(s.detail)}</span>}
                {s.warning && <span className="block text-[15px] font-medium text-ink"><span aria-hidden="true">⚠︎ </span>{fill(s.warning)}</span>}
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
  const state = useAsync(
    async () => ({
      plan: await repo.getLatestPlan(),
      accounts: await repo.listAccounts(),
    }),
    [repo],
  );
  const [account, setAccount] = useState<AccountRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(today());
  const [amount, setAmount] = useState<number | undefined>(undefined);
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    if (state.data && platform) {
      setAccount(state.data.accounts.find((a) => a.platformId === platform.id) ?? emptyAccount(platform.id));
    }
  }, [state.data, platform]);

  if (!platform) {
    return (
      <div className="space-y-4">
        <BackLink to="/comptes" label="Comptes" />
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

  const plain = (t: string) => t.replace(/^\d+\.\s*/, '');
  const after = account.status === 'alimente' ? guide.afterSections : [];
  const titles = ['Les documents', ...guide.sections.map((x) => plain(x.title)), 'Où en es-tu ?', ...after.map((x) => plain(x.title))];
  const statusIndex = guide.sections.length + 1;
  const current = Math.min(step ?? initialStep(), titles.length - 1);
  function initialStep() {
    if (account!.status === 'alimente' && after.length > 0) return statusIndex + 1;
    if (!fillingIn) return statusIndex;
    const lists = [guide.documents, ...guide.sections.map((x) => x.steps)];
    const open = lists.findIndex((l) => l.some((x) => !account!.doneSteps.includes(x.id)));
    return open === -1 ? statusIndex : open;
  }
  const go = (i: number) => {
    setStep(i);
    scrollContentToTop();
  };
  const toggle = (id: string) => void save(toggleStep(account, id));

  return (
    <div>
      <BackLink to="/comptes" label="Comptes" />
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h1>{platform.name}</h1>
        <StatusBadge status={account.status} />
      </div>
      <p className="mb-4 text-muted">
        {ENVELOPE_LABELS[platform.envelope]}, {guide.duration} pour le dossier
      </p>

      <StepNav label={`Étapes chez ${platform.name}`} steps={titles} current={current} onChange={go} />

      {error && (
        <div className="mb-4">
          <Notice level="bloquant">{error}</Notice>
        </div>
      )}

      {current === 0 && <Checklist steps={guide.documents} done={account.doneSteps} disabled={saving} onToggle={toggle} />}

      {current > 0 && current < statusIndex && (
        <div className="space-y-5">
          {current === 1 && <p className="text-[15px] text-body">{guide.where}</p>}
          <Checklist steps={guide.sections[current - 1].steps} done={account.doneSteps} disabled={saving} onToggle={toggle} />
          {fillingIn && (
            <a href={guide.startUrl} target="_blank" rel="noreferrer" className="btn-secondary">
              Ouvrir {platform.name}
            </a>
          )}
        </div>
      )}

      {current === statusIndex && (
        <div className="space-y-4">
          {fillingIn && (
            <>
              <p className="text-[15px] text-body">
                Quand tu as validé ton dossier sur {platform.name}, dis-le ici : on suivra le délai de validation. {guide.validationDelay}
              </p>
              <button type="button" className="btn-primary" disabled={saving} onClick={() => void save(markSubmitted(account))}>
                J'ai envoyé mon dossier
              </button>
            </>
          )}

          {account.status === 'en_attente' && (
            <>
              <p className="text-[15px] text-body">
                Dossier envoyé {account.submittedAt ? `le ${formatDate(account.submittedAt)}` : ''}. {guide.validationDelay}
              </p>
              {waiting !== null && waiting > guide.validationDays && (
                <Notice level="attention">
                  Sans nouvelle depuis {waiting} jours. {guide.ifLate}
                </Notice>
              )}
              <label className="block space-y-1">
                <span className="text-[15px] text-body">Date de l'e-mail de confirmation</span>
                <input type="date" className="input" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
              </label>
              <button type="button" className="btn-primary" disabled={saving || !date} onClick={() => void save(markOpened(account, date))}>
                Mon compte est validé
              </button>
            </>
          )}

          {account.status === 'ouvert' && (
            <>
              <p className="text-[15px] text-body">
                Premier versement conseillé : <strong className="text-ink">{formatEuros(advice)}</strong>. {guide.firstDeposit}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <EuroInput label="Montant versé" value={amount} onChange={setAmount} placeholder={String(advice)} />
                <label className="block space-y-1">
                  <span className="text-[15px] text-body">Date du versement</span>
                  <input type="date" className="input" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
                </label>
              </div>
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
              {after.length > 0 && ' Il reste ton premier achat et les versements automatiques, aux étapes suivantes.'}
            </Notice>
          )}

          {account.status !== 'a_ouvrir' && account.status !== 'en_cours' && (
            <button type="button" className="btn-link" disabled={saving} onClick={() => void save(stepBack(account))}>
              Annuler la dernière étape
            </button>
          )}
        </div>
      )}

      {current > statusIndex && (
        <div className="space-y-5">
          <Checklist
            steps={after[current - statusIndex - 1].steps}
            done={account.doneSteps}
            disabled={saving}
            vars={vars}
            onToggle={toggle}
          />
          {current === titles.length - 1 && (
            <Link to="/point" className="btn-primary">
              Aller au point du mois
            </Link>
          )}
        </div>
      )}

      <StepFooter
        onBack={current > 0 ? () => go(current - 1) : undefined}
        onNext={current < titles.length - 1 ? () => go(current + 1) : undefined}
      />

      <p className="mt-6 text-[13px] text-muted">
        Guide rédigé le {formatDate(guide.writtenOn)} à partir des informations publiques de {platform.name}. Les écrans peuvent avoir
        changé depuis : en cas de doute, suis ce que la plateforme affiche. Sources :{' '}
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
