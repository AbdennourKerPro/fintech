import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="card mt-6 space-y-3">
      <h1 className="text-xl font-semibold">Page introuvable</h1>
      <Link to="/" className="btn-link">
        Revenir à l'accueil
      </Link>
    </div>
  );
}
