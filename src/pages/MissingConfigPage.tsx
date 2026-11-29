export function MissingConfigPage() {
  return (
    <div className="card mt-6 space-y-3">
      <h1 className="text-xl font-semibold">Configuration manquante</h1>
      <p className="text-sm text-stone-600 dark:text-stone-400">
        L'app a été construite sans les variables <code>VITE_SUPABASE_URL</code> et{' '}
        <code>VITE_SUPABASE_ANON_KEY</code>. Ajoute-les (fichier <code>.env.local</code> en local, ou
        variables du dépôt GitHub pour la version en ligne), puis reconstruis l'app. Voir{' '}
        <code>docs/SETUP.md</code>.
      </p>
    </div>
  );
}
