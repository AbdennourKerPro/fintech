import { Link } from 'react-router-dom';
import { ProfileSummary } from '../components/ProfileSummary';
import { ErrorBox, Loading, Notice } from '../components/ui';
import { ENVELOPE_LABELS } from '../domain/allocation';
import { formatDate, formatEuros } from '../domain/profile';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

export function ProfilePage() {
  const repo = useRepo();
  const state = useAsync(async () => ({ profile: await repo.getProfile(), plans: await repo.listPlans() }), [repo]);

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { profile, plans } = state.data!;

  if (!profile) {
    return (
      <div className="card mt-4 space-y-3">
        <h1 className="text-xl font-semibold">Ton profil</h1>
        <p>Tu n'as pas encore de profil. Une dizaine de questions, environ 10 minutes.</p>
        <Link to="/profil/questionnaire" className="btn-primary">
          Commencer mon profil
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5 pt-2">
      <h1 className="text-2xl font-semibold">Ton profil</h1>
      {profile.status === 'validated' && profile.validatedAt ? (
        <Notice level="info">Fiche validée le {formatDate(profile.validatedAt)}.</Notice>
      ) : (
        <Notice level="attention">
          Ton profil a été modifié et n'est pas encore validé : ta recommandation attend ta validation.
        </Notice>
      )}
      <div className="card py-1">
        <ProfileSummary answers={profile.answers} />
      </div>
      {profile.status === 'validated' ? (
        <>
          <Link to="/profil/ajuster" className="btn-primary">
            Ajuster mon profil
          </Link>
          <Link to="/plan" className="btn-secondary">
            Voir mon plan
          </Link>
        </>
      ) : (
        <Link to="/profil/questionnaire" className="btn-primary">
          Reprendre et valider
        </Link>
      )}
      {plans.length > 1 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Historique de ton plan</h2>
          <ul className="card space-y-1 text-sm">
            {plans.map((p) => (
              <li key={p.id}>
                <strong>{formatDate(p.createdAt)}</strong> : {formatEuros(p.allocation.monthly)} par mois,{' '}
                {p.allocation.pockets.map((k) => `${ENVELOPE_LABELS[k.envelope]} ${k.pct} %`).join(', ')}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
