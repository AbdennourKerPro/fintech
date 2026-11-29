import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useAuth } from './lib/auth';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MissingConfigPage } from './pages/MissingConfigPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App({ configured }: { configured: boolean }) {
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
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    );
  }

  return <Layout>{content}</Layout>;
}
