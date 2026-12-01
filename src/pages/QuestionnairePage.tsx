import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { suggestedRetraitsPct } from '../domain/allocation';
import {
  AUTONOMY_LABELS,
  BANK_LABELS,
  DEVICE_LABELS,
  EXISTING_LABELS,
  OBJECTIVE_LABELS,
  PRECAUTION_LABELS,
  RHYTHM_LABELS,
  RULE_LABELS,
  SCENARIOS,
  SCENARIO_CHOICES,
  STEPS,
  TAX_LABELS,
  emptyAnswers,
  firstIncompleteStep,
  stepError,
  type ProfileAnswers,
  type StepId,
} from '../domain/profile';
import { ChoiceList, EuroInput, ErrorBox, Loading, MultiChoiceList, Notice } from '../components/ui';
import { ProfileSummary } from '../components/ProfileSummary';
import { useRepo } from '../lib/repoContext';

function options<T extends string>(labels: Record<T, string>) {
  return (Object.keys(labels) as T[]).map((value) => ({
    value,
    label: labels[value],
  }));
}

const YES_NO = [
  { value: 'oui', label: 'Oui' },
  { value: 'non', label: 'Non' },
] as const;

function yesNo(v: boolean | undefined): 'oui' | 'non' | undefined {
  return v === undefined ? undefined : v ? 'oui' : 'non';
}

const TITLES: Record<StepId, string> = {
  accueil: 'On construit ton profil',
  objectif: 'Quel est ton objectif ?',
  precaution: 'As-tu une épargne de précaution ?',
  mensuel: 'Combien veux-tu investir chaque mois ?',
  depart: 'As-tu une somme à placer dès maintenant ?',
  retrait: 'Quand veux-tu récupérer tes gains ?',
  risque: 'Ton rapport au risque',
  existant: 'Ce que tu as déjà',
  fiscalite: 'Ta situation fiscale, en simple',
  preferences: 'Tes préférences',
  fiche: 'Ta fiche profil',
};

export function QuestionnairePage() {
  const repo = useRepo();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [answers, setAnswers] = useState<ProfileAnswers | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const raw = params.get('etape');
  const requested = raw === null || raw === '' ? NaN : Number(raw);
  const stepIndex = Number.isInteger(requested) && requested >= 0 && requested < STEPS.length ? requested : null;

  useEffect(() => {
    let alive = true;
    repo
      .getProfile()
      .then((p) => {
        if (!alive) return;
        const a = p?.answers ?? emptyAnswers();
        setAnswers(a);
        if (stepIndex === null) {
          const resume = p && p.status === 'draft' ? Math.min(p.currentStep, firstIncompleteStep(a)) : 0;
          setParams({ etape: String(resume) }, { replace: true });
        }
      })
      .catch((e: unknown) => alive && setLoadError(e instanceof Error ? e.message : 'Erreur inattendue.'));
    return () => {
      alive = false;
    };
    // Chargement initial uniquement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo]);

  if (loadError) return <ErrorBox message={loadError} onRetry={() => window.location.reload()} />;
  if (!answers || stepIndex === null) return <Loading />;

  const step = STEPS[stepIndex];
  const update = (patch: Partial<ProfileAnswers>) => {
    setError(null);
    setAnswers({ ...answers, ...patch });
  };
  const goTo = (i: number) => {
    setError(null);
    setParams({ etape: String(i) });
    window.scrollTo?.(0, 0);
  };

  async function next() {
    const problem = stepError(step, answers!);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      // Depuis la fiche, « Continuer » y ramène directement.
      const backToSheet = params.get('retour') === 'fiche';
      const nextIndex = backToSheet ? STEPS.length - 1 : Math.min(stepIndex! + 1, STEPS.length - 1);
      if (step !== 'accueil') await repo.saveDraft(answers!, nextIndex);
      goTo(nextIndex);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function validate() {
    const firstMissing = firstIncompleteStep(answers!);
    if (STEPS[firstMissing] !== 'fiche') {
      goTo(firstMissing);
      setError(stepError(STEPS[firstMissing], answers!));
      return;
    }
    setBusy(true);
    try {
      await repo.validateProfile(answers!);
      navigate('/plan');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Validation impossible.');
      setBusy(false);
    }
  }

  const numbered = stepIndex > 0 && step !== 'fiche';

  return (
    <div className="space-y-5">
      {numbered && (
        <div className="space-y-2">
          <div className="flex gap-1" aria-hidden>
            {STEPS.slice(1, -1).map((id, i) => (
              <span key={id} className={`h-1 flex-1 rounded-full ${i < stepIndex ? 'bg-galaxy-lavender' : 'bg-stone-800'}`} />
            ))}
          </div>
          <p className="font-display text-[13px] text-stone-400">
            Étape {stepIndex} sur {STEPS.length - 2}
          </p>
        </div>
      )}

      <h1>{TITLES[step].replace(' ?', '\u00a0?')}</h1>

      <StepBody step={step} answers={answers} update={update} />

      {error && <Notice level="bloquant">{error}</Notice>}

      <div className="flex flex-row-reverse gap-3 pt-2">
        {step === 'fiche' ? (
          <button type="button" className="btn-primary flex-[2]" disabled={busy} onClick={() => void validate()}>
            {busy ? 'Enregistrement…' : "C'est bien moi"}
          </button>
        ) : (
          <button type="button" className="btn-primary flex-[2]" disabled={busy} onClick={() => void next()}>
            {busy ? 'Enregistrement…' : step === 'accueil' ? 'Commencer' : 'Continuer'}
          </button>
        )}
        {stepIndex > 0 && (
          <button type="button" className="btn-secondary flex-1" disabled={busy} onClick={() => goTo(stepIndex - 1)}>
            Retour
          </button>
        )}
      </div>
    </div>
  );
}

function Help({ children }: { children: ReactNode }) {
  return <p className="text-[15px] text-stone-400">{children}</p>;
}

function StepBody({
  step,
  answers: a,
  update,
}: {
  step: StepId;
  answers: ProfileAnswers;
  update: (patch: Partial<ProfileAnswers>) => void;
}) {
  switch (step) {
    case 'accueil':
      return (
        <div className="card space-y-3">
          <p>Une dizaine de questions simples, environ 10 minutes. Tu n'as rien à savoir pour commencer.</p>
          <p>
            L'outil te guide mais ne touche jamais à ton argent : c'est toi qui agis sur tes comptes. Ce n'est pas un conseiller financier
            agréé.
          </p>
          <p>Tes réponses sont enregistrées à chaque étape : tu peux t'arrêter et reprendre plus tard.</p>
        </div>
      );

    case 'objectif':
      return (
        <>
          <Help>Plusieurs choix possibles.</Help>
          <MultiChoiceList options={options(OBJECTIVE_LABELS)} values={a.objectives} onChange={(objectives) => update({ objectives })} />
        </>
      );

    case 'precaution':
      return (
        <>
          <Help>L'équivalent de 3 à 6 mois de dépenses, disponible immédiatement (Livret A, LDDS…).</Help>
          <ChoiceList
            name="Épargne de précaution"
            options={options(PRECAUTION_LABELS)}
            value={a.precaution}
            onChange={(precaution) => update({ precaution })}
          />
          {a.precaution === 'non' && (
            <Notice level="info">
              Pas de souci, beaucoup commencent ainsi. On t'expliquera comment la constituer en parallèle, sans bloquer ton plan.
            </Notice>
          )}
        </>
      );

    case 'mensuel':
      return (
        <>
          <EuroInput label="Montant mensuel" placeholder="200" value={a.monthly} onChange={(monthly) => update({ monthly })} />
          <div className="space-y-2">
            <p className="font-bold text-stone-50">
              Si ce mois-ci tu avais une dépense imprévue, pourrais-tu quand même verser ce montant ?
            </p>
            <ChoiceList
              name="Confort du montant"
              options={[...YES_NO]}
              value={yesNo(a.confortableIfUnexpected)}
              onChange={(v) => update({ confortableIfUnexpected: v === 'oui' })}
            />
          </div>
          {a.confortableIfUnexpected === false && (
            <Notice level="info">
              Mieux vaut un montant plus bas tenu tous les mois qu'un montant élevé qu'on interrompt. Tu pourras l'augmenter plus tard.
            </Notice>
          )}
        </>
      );

    case 'depart':
      return (
        <>
          <Help>En plus du mensuel. Laisse vide si tu n'en as pas.</Help>
          <EuroInput label="Montant de départ" placeholder="0" value={a.initial} onChange={(initial) => update({ initial })} />
        </>
      );

    case 'retrait': {
      const effect = a.rhythm ? suggestedRetraitsPct(a).reason : null;
      return (
        <>
          <ChoiceList
            name="Rythme de retrait"
            options={options(RHYTHM_LABELS)}
            value={a.rhythm}
            onChange={(rhythm) => update({ rhythm })}
          />
          {a.rhythm === 'date' && (
            <label className="block space-y-1">
              <span className="text-sm font-medium">Date du retrait</span>
              <input
                type="date"
                className="input"
                value={a.withdrawalDate ?? ''}
                onChange={(e) => update({ withdrawalDate: e.target.value || undefined })}
              />
            </label>
          )}
          {effect && <Notice level="info">{effect}</Notice>}
          <div className="space-y-2 pt-2">
            <p className="font-bold text-stone-50">Que veux-tu retirer à chaque fois ?</p>
            <ChoiceList name="Règle de retrait" options={options(RULE_LABELS)} value={a.rule} onChange={(rule) => update({ rule })} />
          </div>
          {a.rule === 'part_gains' && (
            <label className="block space-y-1">
              <span className="text-sm font-medium">Part des gains à retirer (%)</span>
              <input
                className="input"
                inputMode="numeric"
                placeholder="50"
                value={a.gainsShare ?? ''}
                onChange={(e) => {
                  const d = e.target.value.replace(/\D/g, '');
                  update({ gainsShare: d === '' ? undefined : Number(d) });
                }}
              />
            </label>
          )}
        </>
      );
    }

    case 'risque':
      return (
        <>
          <Help>Pas de bonne ou de mauvaise réponse : réponds comme tu réagirais vraiment.</Help>
          {SCENARIOS.map((s, i) => (
            <div key={s.id} className="card space-y-3">
              <p className="font-bold text-stone-50">{s.text}</p>
              <ChoiceList
                name={`Scénario ${i + 1}`}
                options={options(SCENARIO_CHOICES)}
                value={a.scenarios[i]}
                onChange={(v) => {
                  const scenarios = [...a.scenarios];
                  scenarios[i] = v;
                  update({ scenarios });
                }}
              />
            </div>
          ))}
        </>
      );

    case 'existant':
      return (
        <>
          <Help>
            Coche ce que tu as déjà. Pour le PEA et l'assurance-vie, la date d'ouverture compte pour la fiscalité : indique-la si tu la
            connais, même approximativement.
          </Help>
          <div className="space-y-2">
            {(Object.keys(EXISTING_LABELS) as (keyof ProfileAnswers['existing'])[]).map((k) => {
              const acc = a.existing[k];
              const withDate = k === 'pea' || k === 'assuranceVie' || k === 'cto';
              return (
                <div key={k} className={`choice ${acc.has ? 'choice-selected' : ''}`}>
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-brand-700"
                      checked={acc.has}
                      onChange={(e) =>
                        update({
                          existing: {
                            ...a.existing,
                            [k]: {
                              has: e.target.checked,
                              openedOn: acc.openedOn,
                            },
                          },
                        })
                      }
                    />
                    <span className="font-medium">{EXISTING_LABELS[k]}</span>
                  </label>
                  {acc.has && withDate && (
                    <label className="mt-3 block space-y-1">
                      <span className="text-sm">Date d'ouverture (approximative)</span>
                      <input
                        type="date"
                        className="input"
                        value={acc.openedOn ?? ''}
                        onChange={(e) =>
                          update({
                            existing: {
                              ...a.existing,
                              [k]: {
                                has: true,
                                openedOn: e.target.value || undefined,
                              },
                            },
                          })
                        }
                      />
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        </>
      );

    case 'fiscalite':
      return (
        <>
          <div className="space-y-2">
            <p className="font-bold text-stone-50">Es-tu résident fiscal en France ?</p>
            <ChoiceList
              name="Résidence fiscale"
              options={[...YES_NO]}
              value={yesNo(a.frenchTaxResident)}
              onChange={(v) => update({ frenchTaxResident: v === 'oui' })}
            />
          </div>
          <div className="space-y-2">
            <p className="font-bold text-stone-50">Ta tranche d'imposition (taux marginal)</p>
            <Help>
              Elle sert à estimer l'impôt sur tes retraits. Si tu ne la connais pas, choisis « Je ne sais pas » : l'outil prendra une
              hypothèse prudente et te le dira.
            </Help>
            <ChoiceList
              name="Tranche d'imposition"
              options={options(TAX_LABELS)}
              value={a.taxBracket}
              onChange={(taxBracket) => update({ taxBracket })}
            />
          </div>
        </>
      );

    case 'preferences':
      return (
        <>
          <div className="space-y-2">
            <p className="font-bold text-stone-50">Tu gères tes comptes plutôt…</p>
            <ChoiceList name="Appareil" options={options(DEVICE_LABELS)} value={a.device} onChange={(device) => update({ device })} />
          </div>
          <div className="space-y-2">
            <p className="font-bold text-stone-50">Tu préfères…</p>
            <ChoiceList name="Type de banque" options={options(BANK_LABELS)} value={a.bank} onChange={(bank) => update({ bank })} />
          </div>
          <div className="space-y-2">
            <p className="font-bold text-stone-50">Pour tes placements, tu veux…</p>
            <ChoiceList
              name="Autonomie"
              options={options(AUTONOMY_LABELS)}
              value={a.autonomy}
              onChange={(autonomy) => update({ autonomy })}
            />
          </div>
        </>
      );

    case 'fiche':
      return (
        <>
          <Help>Vérifie chaque ligne. Tu peux la modifier d'un tap ; ta fiche sera la base de ta recommandation.</Help>
          <div className="card py-1">
            <ProfileSummary answers={a} />
          </div>
        </>
      );
  }
}
