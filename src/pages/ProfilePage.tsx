import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PLAN_TABS, Segments, SectionTabs } from '../components/AppShell';
import { ProfileSummary } from '../components/ProfileSummary';
import { InfoRow } from '../components/Rows';
import { ErrorBox, Loading, Notice } from '../components/ui';
import { ENVELOPE_LABELS } from '../domain/allocation';
import { type Settings, nextReminder } from '../domain/checkin';
import { formatDate, formatEuros } from '../domain/profile';
import { useAuth } from '../lib/auth';
import { useRepo } from '../lib/repoContext';
import { useAsync } from '../lib/useAsync';

function ReminderSettings({ initial }: { initial: Settings }) {
  const repo = useRepo();
  const [settings, setSettings] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setSettings(initial), [initial]);

  async function update(next: Settings) {
    setSettings(next);
    setSaved(false);
    setError(null);
    try {
      await repo.saveSettings(next);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    }
  }

  return (
    <div className="space-y-4">
      <label className="row cursor-pointer border-t border-stone-800">
        <span className="font-bold">E-mail pour le point du mois</span>
        <input
          type="checkbox"
          className="h-6 w-6 accent-galaxy-lavender"
          checked={settings.emailEnabled}
          onChange={(e) => void update({ ...settings, emailEnabled: e.target.checked })}
        />
      </label>
      <label className="block space-y-1.5">
        <span className="font-bold">Jour du mois</span>
        <select
          className="input"
          value={settings.reminderDay}
          onChange={(e) => void update({ ...settings, reminderDay: Number(e.target.value) })}
        >
          {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              Le {d}
            </option>
          ))}
        </select>
      </label>
      <p className="text-[15px] text-stone-400">
        {settings.emailEnabled
          ? `Prochain rappel le ${formatDate(nextReminder(settings).toISOString())}, vers 8 h. Choisis un jour qui suit tes prélèvements automatiques. Il signale aussi les bilans et les retraits.`
          : 'Pas d’e-mail : pense à revenir chaque mois.'}
        {saved && ' Enregistré.'}
      </p>
      {error && <Notice level="bloquant">{error}</Notice>}
    </div>
  );
}

function SignOutButton() {
  const { signOut } = useAuth();
  return (
    <button type="button" className="btn-secondary" onClick={() => void signOut()}>
      Se déconnecter
    </button>
  );
}

type Segment = 'reponses' | 'rappel' | 'compte';

export function ProfilePage() {
  const repo = useRepo();
  const [segment, setSegment] = useState<Segment>('reponses');
  const state = useAsync(
    async () => ({
      profile: await repo.getProfile(),
      plans: await repo.listPlans(),
      settings: await repo.getSettings(),
    }),
    [repo],
  );

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorBox message={state.error} onRetry={state.reload} />;
  const { profile, plans, settings } = state.data!;

  return (
    <div>
      <h1 className="mb-3">Plan</h1>
      <SectionTabs items={PLAN_TABS} />
      <Segments
        label="Sections du profil"
        value={segment}
        onChange={setSegment}
        options={[
          { value: 'reponses', label: 'Réponses' },
          { value: 'rappel', label: 'Rappel' },
          { value: 'compte', label: 'Historique' },
        ]}
      >
        {segment === 'reponses' &&
          (!profile ? (
            <div className="space-y-4">
              <p className="text-stone-300">Une dizaine de questions, environ 10 minutes.</p>
              <Link to="/profil/questionnaire" className="btn-primary">
                Commencer mon profil
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {profile.status !== 'validated' && (
                <Notice level="attention">
                  Ton profil a été modifié et n’est pas encore validé : ta recommandation attend ta validation.
                </Notice>
              )}
              {profile.status === 'validated' ? (
                <Link to="/profil/ajuster" className="btn-primary">
                  Ajuster mon montant ou mes retraits
                </Link>
              ) : (
                <Link to="/profil/questionnaire" className="btn-primary">
                  Reprendre et valider
                </Link>
              )}
              <ProfileSummary answers={profile.answers} />
              {profile.validatedAt && <p className="text-[15px] text-stone-400">Fiche validée le {formatDate(profile.validatedAt)}.</p>}
            </div>
          ))}

        {segment === 'rappel' && <ReminderSettings initial={settings} />}

        {segment === 'compte' && (
          <div className="space-y-6">
            {plans.length === 0 ? (
              <p className="text-stone-300">Ton premier plan validé s’affichera ici.</p>
            ) : (
              <ul className="border-t border-stone-800">
                {plans.map((p) => (
                  <li key={p.id}>
                    <InfoRow
                      label={`Plan du ${formatDate(p.createdAt)}`}
                      sub={p.allocation.pockets.map((k) => `${ENVELOPE_LABELS[k.envelope]} ${k.pct} %`).join(', ')}
                      value={<span className="figure">{formatEuros(p.allocation.monthly)}</span>}
                    />
                  </li>
                ))}
              </ul>
            )}
            <SignOutButton />
            <p className="text-xs leading-snug text-stone-500">
              Aide personnelle à la décision, pas un conseil en investissement réglementé. Investir en bourse comporte un risque de perte en
              capital.
            </p>
          </div>
        )}
      </Segments>
    </div>
  );
}
