import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="space-y-3 pt-6">
      <h1>Page introuvable</h1>
      <Link to="/" className="btn-link">
        Revenir à l'accueil
      </Link>
    </div>
  );
}
