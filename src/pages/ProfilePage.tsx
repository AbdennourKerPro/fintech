import { Link } from 'react-router-dom';
import { ProfileSummary } from '../components/ProfileSummary';
import { ErrorBox, Loading, Notice } from '../components/ui';
import { formatDate } from '../domain/profile';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

export function ProfilePage() {
  const repo = useRepo();
  const state = useAsync(() => repo.getProfile(), [repo]);

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const profile = state.data;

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
        <Link to="/plan" className="btn-primary">
          Voir mon plan
        </Link>
      ) : (
        <Link to="/profil/questionnaire" className="btn-primary">
          Reprendre et valider
        </Link>
      )}
    </div>
  );
}
