import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useAuth } from './lib/auth';
import { AccountsPage } from './pages/AccountsPage';
import { AjusterPage } from './pages/AjusterPage';
import { BilanPage } from './pages/BilanPage';
import { GuidePage } from './pages/GuidePage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MissingConfigPage } from './pages/MissingConfigPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PointPage } from './pages/PointPage';
import { PlanPage } from './pages/PlanPage';
import { ProfilePage } from './pages/ProfilePage';
import { QuestionnairePage } from './pages/QuestionnairePage';
import { RetraitPage } from './pages/RetraitPage';
import { SuiviPage } from './pages/SuiviPage';
import { RepoProvider } from './lib/repoContext';
import type { Repo } from './lib/repo';

export function App({ configured, repo }: { configured: boolean; repo?: Repo }) {
  const { session } = useAuth();

  let content;
  if (!configured) {
    content = <MissingConfigPage />;
  } else if (session === undefined) {
    content = <p className="pt-10 text-center text-stone-500">Chargement…</p>;
  } else if (session === null) {
    content = <LoginPage />;
  } else {
    content = (
      <RepoProvider repo={repo}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/profil" element={<ProfilePage />} />
          <Route path="/profil/questionnaire" element={<QuestionnairePage />} />
          <Route path="/profil/ajuster" element={<AjusterPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/comptes" element={<AccountsPage />} />
          <Route path="/comptes/:platformId" element={<GuidePage />} />
          <Route path="/point" element={<PointPage />} />
          <Route path="/suivi" element={<SuiviPage />} />
          <Route path="/bilan" element={<BilanPage />} />
          <Route path="/retrait" element={<RetraitPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </RepoProvider>
    );
  }

  return <Layout>{content}</Layout>;
}
