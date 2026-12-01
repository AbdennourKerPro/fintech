export function MissingConfigPage() {
  return (
    <div className="space-y-3 pt-6">
      <h1>Configuration manquante</h1>
      <p className="text-sm text-stone-400">
        L'app a été construite sans les variables <code>VITE_SUPABASE_URL</code> et <code>VITE_SUPABASE_ANON_KEY</code>. Ajoute-les (fichier{' '}
        <code>.env.local</code> en local, ou variables du dépôt GitHub pour la version en ligne), puis reconstruis l'app. Voir{' '}
        <code>docs/SETUP.md</code>.
      </p>
    </div>
  );
}
