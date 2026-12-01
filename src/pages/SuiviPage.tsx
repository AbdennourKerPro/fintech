import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Segments } from '../components/AppShell';
import { InfoRow, LinkRow } from '../components/Rows';
import { TrackingFigures, formatGain } from '../components/TrackingFigures';
import { ErrorBox, Loading } from '../components/ui';
import { ENVELOPE_LABELS } from '../domain/allocation';
import { formatMonth } from '../domain/checkin';
import { formatDate, formatEuros } from '../domain/profile';
import { type AccountTracking, firstFundedOn, isReviewDue, nextReviewOn, summarizeTracking } from '../domain/tracking';
import { useRepo } from '../lib/repoContext';
import { platformById } from '../domain/accounts';
import { isWithdrawalDue, nextWithdrawalOn, withdrawalSource } from '../domain/withdrawals';
import { useAsync } from '../lib/useAsync';

export function regularityText(done: number, due: number): string {
  if (due === 0) return 'Ton premier mois de versements commence : rendez-vous au point du mois.';
  const base = `${done} versement${done > 1 ? 's' : ''} noté${done > 1 ? 's' : ''} sur ${due} mois prévu${due > 1 ? 's' : ''}, tous comptes confondus.`;
  if (done >= due) return `${base} Parfait, continue comme ça.`;
  if (done >= due * 0.8) return `${base} Très bien : la régularité compte plus que le montant.`;
  return `${base} Si un mois n’a pas été noté, tu peux le rattraper dans le point du mois ; sinon, reprends simplement le mois prochain.`;
}

type Segment = 'chiffres' | 'comptes' | 'historique';

function AccountRow({ t }: { t: AccountTracking }) {
  const gain = t.value === null ? null : t.value + t.withdrawn - t.deposited;
  return (
    <li className="border-b border-stone-800 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-bold">
          {ENVELOPE_LABELS[t.platform.envelope]} <span className="font-normal text-stone-400">chez {t.platform.name}</span>
        </h3>
        <span className="figure shrink-0 text-lg">{formatEuros(t.value ?? t.deposited)}</span>
      </div>
      <p className="text-[15px] text-stone-400">
        {formatEuros(t.deposited)} versés depuis le {formatDate(t.fundedOn)}
        {t.withdrawn > 0 && `, ${formatEuros(t.withdrawn)} retirés`}
        {gain !== null && `, ${formatGain(gain)} en ${formatMonth(t.valueMonth!)}`}
      </p>
      <p className="mt-2 text-[15px]">
        <span className="font-bold text-galaxy-lavender">{formatDate(t.milestone.on)}</span>{' '}
        <span className="text-stone-300">{t.milestone.label}</span>
      </p>
    </li>
  );
}

export function SuiviPage() {
  const repo = useRepo();
  const [segment, setSegment] = useState<Segment>('chiffres');
  const state = useAsync(
    async () => ({
      accounts: await repo.listAccounts(),
      checkins: await repo.listAllCheckins(),
      reviews: await repo.listReviews(),
      withdrawals: await repo.listWithdrawals(),
      profile: await repo.getProfile(),
    }),
    [repo],
  );
  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { accounts, checkins, reviews, withdrawals, profile } = state.data!;
  const summary = summarizeTracking(accounts, checkins, new Date(), withdrawals);
  const source = withdrawalSource(accounts, (id) => platformById(id)?.envelope);
  const nextOut =
    profile && source?.fundedOn
      ? nextWithdrawalOn(
          profile.answers,
          source.fundedOn,
          withdrawals.filter((w) => w.platformId === source.platformId).at(-1)?.doneOn ?? null,
        )
      : null;
  const start = firstFundedOn(accounts);

  if (!start || summary.accounts.length === 0) {
    return (
      <div className="space-y-4">
        <h1>Suivi</h1>
        <p className="text-stone-300">Tes chiffres apparaissent ici dès ton premier versement.</p>
        <Link to="/comptes" className="btn-primary">
          Ouvrir mes comptes
        </Link>
      </div>
    );
  }

  const lastReview = reviews[0]?.doneOn ?? null;
  const due = isReviewDue(start, lastReview);

  return (
    <div>
      <h1 className="mb-4">Suivi</h1>
      <Segments
        label="Sections du suivi"
        value={segment}
        onChange={setSegment}
        options={[
          { value: 'chiffres', label: 'Chiffres' },
          { value: 'comptes', label: 'Comptes' },
          { value: 'historique', label: 'Historique' },
        ]}
      >
        {segment === 'chiffres' && (
          <div className="space-y-3">
            <TrackingFigures summary={summary} />
            <div className="border-t border-stone-800">
              <InfoRow
                label="Régularité"
                sub={
                  summary.monthsDone >= summary.monthsDue
                    ? 'Versements notés chaque mois'
                    : summary.monthsDone >= summary.monthsDue * 0.8
                      ? 'La régularité compte plus que le montant'
                      : 'Un mois oublié se rattrape au point du mois'
                }
                value={
                  <span className="figure text-lg">
                    {summary.monthsDone}/{summary.monthsDue}
                  </span>
                }
              />
              <LinkRow
                to="/bilan"
                title={due ? 'C’est l’heure de ton bilan' : 'Prochain bilan'}
                detail={
                  due
                    ? '10 minutes pour vérifier que le plan te va'
                    : `Le ${formatDate(nextReviewOn(start, lastReview))}, ou maintenant si tu veux`
                }
                urgent={due}
              />
              {nextOut && (
                <LinkRow
                  to="/retrait"
                  title={isWithdrawalDue(nextOut) ? 'C’est le moment de ton retrait' : 'Prochain retrait'}
                  detail={`Échéance du ${formatDate(nextOut)}`}
                  urgent={isWithdrawalDue(nextOut)}
                />
              )}
            </div>
          </div>
        )}

        {segment === 'comptes' && (
          <ul className="border-t border-stone-800">
            {summary.accounts.map((t) => (
              <AccountRow key={t.platform.id} t={t} />
            ))}
          </ul>
        )}

        {segment === 'historique' && (
          <div>
            {reviews.length === 0 && withdrawals.length === 0 && (
              <p className="text-stone-300">Tes bilans et tes retraits s’afficheront ici.</p>
            )}
            <ul className="border-t border-stone-800">
              {[
                ...reviews.map((r) => ({
                  on: r.doneOn,
                  label: 'Bilan',
                  sub: [r.situationChanged ? 'situation modifiée' : null, r.note ? `« ${r.note} »` : null].filter(Boolean).join(', '),
                  value: formatEuros(r.snapshot.value ?? r.snapshot.deposited),
                })),
                ...withdrawals.map((w) => ({
                  on: w.doneOn,
                  label: 'Retrait',
                  sub: `${platformById(w.platformId)?.name ?? ''}`,
                  value: `− ${formatEuros(w.amount)}`,
                })),
              ]
                .sort((a, b) => b.on.localeCompare(a.on))
                .map((e) => (
                  <li key={e.label + e.on}>
                    <InfoRow
                      label={`${e.label} du ${formatDate(e.on)}`}
                      sub={e.sub || undefined}
                      value={<span className="figure">{e.value}</span>}
                    />
                  </li>
                ))}
            </ul>
          </div>
        )}
      </Segments>
    </div>
  );
}
