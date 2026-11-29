import { useAuth } from '../lib/auth';

const NEXT_STEPS = [
  { phase: 2, title: 'Ton profil investisseur', text: 'Montant mensuel, rythme de retrait, rapport au risque.' },
  { phase: 2, title: 'Ton plan', text: 'Enveloppes, plateformes sans frais fixes et placements.' },
  { phase: 3, title: 'Ouvrir tes comptes', text: 'Un guide pas à pas pour chaque plateforme.' },
  { phase: 4, title: 'Le point du mois', text: 'Investir chaque mois en 10 minutes, avec un rappel par e-mail.' },
];

export function HomePage() {
  const { session } = useAuth();
  return (
    <div className="space-y-6">
      <section className="space-y-1 pt-2">
        <h1 className="text-2xl font-semibold">Bonjour</h1>
        <p className="text-stone-600 dark:text-stone-400">
          Tu es connecté avec {session?.user.email}. Le socle de l'outil est en place ; les
          prochaines étapes arrivent ici au fil des phases.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">À venir</h2>
        <ol className="space-y-3">
          {NEXT_STEPS.map((step) => (
            <li key={step.title} className="card">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-semibold">{step.title}</h3>
                <span className="shrink-0 text-xs text-stone-500">Phase {step.phase}</span>
              </div>
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card space-y-2">
        <h2 className="font-semibold">Installer sur ton iPhone</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Dans Safari, touche le bouton Partager, puis «&nbsp;Sur l'écran d'accueil&nbsp;». L'outil s'ouvrira
          alors en plein écran, comme une application.
        </p>
      </section>
    </div>
  );
}
