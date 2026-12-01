import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { completeAnswers } from '../domain/fixtures';
import { emptyAnswers } from '../domain/profile';
import { memoryRepo } from '../lib/repo';
import { RepoProvider } from '../lib/repoContext';
import { PlanPage } from './PlanPage';
import { QuestionnairePage } from './QuestionnairePage';

function renderAt(path: string, repo: ReturnType<typeof memoryRepo>) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RepoProvider repo={repo}>
        <Routes>
          <Route path="/profil/questionnaire" element={<QuestionnairePage />} />
          <Route path="/plan" element={<PlanPage />} />
        </Routes>
      </RepoProvider>
    </MemoryRouter>,
  );
}

const draft = (answers = emptyAnswers(), currentStep = 0) => ({
  answers,
  currentStep,
  status: 'draft' as const,
  validatedAt: null,
  updatedAt: new Date().toISOString(),
});

describe('Questionnaire', () => {
  it('bloque une étape incomplète puis enregistre le brouillon', async () => {
    const repo = memoryRepo();
    const user = userEvent.setup();
    renderAt('/profil/questionnaire?etape=1', repo);

    await user.click(await screen.findByRole('button', { name: 'Continuer' }));
    expect(screen.getByText('Choisis au moins un objectif.')).toBeInTheDocument();
    expect(repo.state.profile).toBeNull();

    await user.click(screen.getByRole('checkbox', { name: /Compléter mes revenus/ }));
    await user.click(screen.getByRole('button', { name: 'Continuer' }));
    expect(await screen.findByText('Étape 2 sur 9')).toBeInTheDocument();
    expect(repo.state.profile?.answers.objectives).toEqual(['revenus']);
    expect(repo.state.profile?.currentStep).toBe(2);
  });

  it('reprend un brouillon là où il s’était arrêté', async () => {
    const repo = memoryRepo({
      profile: draft(completeAnswers({ scenarios: [undefined, undefined, undefined] }), 9),
    });
    renderAt('/profil/questionnaire', repo);
    // L'étape « risque » (6) est la première incomplète.
    expect(await screen.findByText('Étape 6 sur 9')).toBeInTheDocument();
  });

  it('valide la fiche puis affiche le plan', async () => {
    const repo = memoryRepo({ profile: draft(completeAnswers(), 10) });
    const user = userEvent.setup();
    renderAt('/profil/questionnaire?etape=10', repo);

    await user.click(await screen.findByRole('button', { name: "C'est bien moi" }));
    expect(await screen.findByRole('heading', { name: 'Plan' })).toBeInTheDocument();
    expect(repo.state.profile?.status).toBe('validated');
    expect(repo.state.versions).toHaveLength(1);
  });
});

describe('Plan', () => {
  it('propose 40/60 pour des retraits tous les 2 ans et enregistre le réglage', async () => {
    const repo = memoryRepo({
      profile: { ...draft(completeAnswers()), status: 'validated' },
    });
    await repo.validateProfile(completeAnswers());
    const user = userEvent.setup();
    renderAt('/plan', repo);

    const slider = await screen.findByRole('slider', {
      name: 'Part de la poche retraits',
    });
    expect(slider).toHaveValue('40');
    expect(screen.getByText('80 €')).toBeInTheDocument();
    expect(screen.getByText('120 €')).toBeInTheDocument();

    // Simule un déplacement du curseur.
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(slider, { target: { value: '50' } });
    expect(screen.getAllByText('100 €')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Revenir à la proposition/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Valider cette répartition' }));
    expect(await screen.findByText(/Répartition validée le/)).toBeInTheDocument();
    expect(repo.state.plans).toHaveLength(1);
    expect(repo.state.plans[0].allocation.pockets[0].pct).toBe(50);
    expect(repo.state.plans[0].profileVersionId).toBe('v1');

    // Plateformes : 80 € par mois sur l'assurance-vie, sous le minimum de Linxea, donc Lucya.
    fireEvent.change(slider, { target: { value: '40' } });
    await user.click(screen.getByRole('tab', { name: 'Plateformes' }));
    expect(screen.getByRole('button', { name: /Trade Republic \(conseillée\)/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Assurance-vie' }));
    expect(screen.getByRole('button', { name: /Lucya Cardif \(conseillée\)/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('empêche de valider pour un non-résident fiscal', async () => {
    const repo = memoryRepo();
    await repo.validateProfile(completeAnswers({ frenchTaxResident: false }));
    renderAt('/plan', repo);
    expect(await screen.findByRole('button', { name: 'Valider cette répartition' })).toBeDisabled();
  });

  it('renvoie vers le questionnaire sans profil validé', async () => {
    renderAt('/plan', memoryRepo());
    expect(await screen.findByRole('link', { name: 'Commencer mon profil' })).toBeInTheDocument();
  });
});

describe('Ouverture des comptes', () => {
  async function setup() {
    const repo = memoryRepo();
    await repo.validateProfile(completeAnswers({ monthly: 300, initial: 1000 }));
    const { computeAllocation } = await import('../domain/allocation');
    await repo.savePlan(computeAllocation(completeAnswers({ monthly: 300, initial: 1000 })), 'v1');
    return repo;
  }

  it('liste les comptes dans l’ordre, PEA d’abord', async () => {
    const { AccountsPage } = await import('./AccountsPage');
    const repo = await setup();
    render(
      <MemoryRouter>
        <RepoProvider repo={repo}>
          <AccountsPage />
        </RepoProvider>
      </MemoryRouter>,
    );
    const bars = await screen.findAllByRole('progressbar');
    expect(bars.map((b) => b.getAttribute('aria-label'))).toEqual(['Avancement Trade Republic', 'Avancement Linxea Spirit 2']);
    expect(screen.getByRole('link', { name: 'Ouvrir mon PEA' })).toHaveAttribute('href', '/comptes/trade_republic_pea');
  });

  it('enregistre les cases cochées puis suit le compte jusqu’au premier versement', async () => {
    const { GuidePage } = await import('./GuidePage');
    const repo = await setup();
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/comptes/trade_republic_pea']}>
        <RepoProvider repo={repo}>
          <Routes>
            <Route path="/comptes/:platformId" element={<GuidePage />} />
          </Routes>
        </RepoProvider>
      </MemoryRouter>,
    );

    // Le guide s'ouvre sur les documents, puis une étape à la fois.
    await user.click(
      await screen.findByRole('button', {
        name: /Créer ton compte Trade Republic/,
      }),
    );
    await user.click(screen.getByRole('checkbox', { name: /Installe l’application/ }));
    expect(repo.state.accounts[0]).toMatchObject({
      status: 'en_cours',
      doneSteps: ['tr-app'],
    });

    await user.click(screen.getByRole('button', { name: /Où en es-tu/ }));
    await user.click(screen.getByRole('button', { name: "J'ai envoyé mon dossier" }));
    await user.click(await screen.findByRole('button', { name: 'Mon compte est validé' }));
    expect(repo.state.accounts[0].status).toBe('ouvert');

    expect(screen.getByText('600 €')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Montant versé/), '50');
    await user.click(screen.getByRole('button', { name: 'Premier versement fait' }));
    expect(await screen.findByText(/Ton PEA aura 5 ans le/)).toBeInTheDocument();
    expect(repo.state.accounts[0]).toMatchObject({
      status: 'alimente',
      firstDeposit: 50,
    });
    // Le premier achat s'affiche avec le montant du plan, à l'étape suivante.
    await user.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.getByText(/Crée un plan d’investissement de 180/)).toBeInTheDocument();
    expect(screen.getByText(/IE0002XZSHO1/)).toBeInTheDocument();
  });
});

describe('Point du mois', () => {
  it('enregistre un versement et le jour du rappel', async () => {
    const { PointPage } = await import('./PointPage');
    const { computeAllocation } = await import('../domain/allocation');
    const { emptyAccount, markFunded } = await import('../domain/accounts');
    const answers = completeAnswers({ monthly: 300, initial: 1000 });
    const repo = memoryRepo({
      accounts: [markFunded(emptyAccount('trade_republic_pea'), '2026-12-02', 600)],
    });
    await repo.validateProfile(answers);
    await repo.savePlan(computeAllocation(answers), 'v1');
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <RepoProvider repo={repo}>
          <PointPage />
        </RepoProvider>
      </MemoryRouter>,
    );

    // Seul le PEA est alimenté : un seul versement attendu.
    expect(await screen.findByRole('heading', { name: 'PEA chez Trade Republic' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Linxea/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Bien passé' }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect((await screen.findAllByText(/180 € versés sur 180 € prévus/)).length).toBeGreaterThan(0);
    expect(repo.state.checkins[0]).toMatchObject({
      platformId: 'trade_republic_pea',
      status: 'fait',
      deposited: 180,
    });
  });

  it('règle le jour du rappel depuis le profil', async () => {
    const { ProfilePage } = await import('./ProfilePage');
    const repo = memoryRepo();
    await repo.validateProfile(completeAnswers());
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <RepoProvider repo={repo}>
          <ProfilePage />
        </RepoProvider>
      </MemoryRouter>,
    );
    await user.click(await screen.findByRole('tab', { name: 'Rappel' }));
    await user.selectOptions(screen.getByRole('combobox'), '12');
    expect(repo.state.settings.reminderDay).toBe(12);
  });
});

describe('Suivi et bilan', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 30, 12));
  });
  afterEach(() => vi.useRealTimers());

  async function setup() {
    const { computeAllocation } = await import('../domain/allocation');
    const { emptyAccount, markFunded } = await import('../domain/accounts');
    const answers = completeAnswers({ monthly: 300, initial: 1000 });
    const repo = memoryRepo({
      accounts: [markFunded(emptyAccount('trade_republic_pea'), '2026-05-04', 600)],
      checkins: [
        {
          month: '2026-06-01',
          platformId: 'trade_republic_pea',
          planned: 180,
          status: 'fait',
          deposited: 180,
          reportedValue: null,
        },
        {
          month: '2026-07-01',
          platformId: 'trade_republic_pea',
          planned: 180,
          status: 'saute',
          deposited: 0,
          reportedValue: null,
        },
        {
          month: '2026-11-01',
          platformId: 'trade_republic_pea',
          planned: 180,
          status: 'fait',
          deposited: 180,
          reportedValue: 1050,
        },
      ],
    });
    await repo.validateProfile(answers);
    await repo.savePlan(computeAllocation(answers), 'v1');
    return repo;
  }

  it('montre les chiffres, la comparaison au Livret A et le bilan dû', async () => {
    const { SuiviPage } = await import('./SuiviPage');
    const repo = await setup();
    render(
      <MemoryRouter>
        <RepoProvider repo={repo}>
          <SuiviPage />
        </RepoProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Suivi' })).toBeInTheDocument();
    expect(screen.getByText('960 €')).toBeInTheDocument();
    // Gain sur le PEA dont la valeur est connue : 1 050 − 960.
    expect(screen.getAllByText(/^\+\s90\s€$/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Tu fais mieux que le Livret A/)).toBeInTheDocument();
    expect(screen.getByText('C’est l’heure de ton bilan')).toBeInTheDocument();
    expect(screen.getByText('2/6')).toBeInTheDocument();
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole('tab', { name: 'Chiffres' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Comptes', selected: true })).toHaveFocus();
    const panel = screen.getByRole('tabpanel', { name: 'Comptes' });
    expect(panel).toHaveTextContent('4 mai 2031');
    await user.tab();
    expect(panel).toHaveFocus();
  });

  it('enregistre le bilan et renvoie vers le profil si la situation a changé', async () => {
    const { BilanPage } = await import('./BilanPage');
    const repo = await setup();
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <RepoProvider repo={repo}>
          <BilanPage />
        </RepoProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Ton bilan' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '4. Et toi' }));
    await user.click(screen.getByRole('button', { name: 'Terminer mon bilan' }));
    expect(screen.getByText('Dis-moi si ta situation a changé.')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Quelque chose a changé/ }));
    await user.type(screen.getByRole('textbox'), 'Prime en mars');
    await user.click(screen.getByRole('button', { name: 'Terminer mon bilan' }));
    expect(await screen.findByRole('heading', { name: 'Bilan enregistré' })).toBeInTheDocument();
    expect(screen.getByText(/Prochain bilan le 4 mai 2027/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mettre à jour mon profil' })).toHaveAttribute('href', '/profil/ajuster');
    expect(repo.state.reviews[0]).toMatchObject({
      doneOn: '2026-11-30',
      situationChanged: true,
      note: 'Prime en mars',
    });
  });
});

describe('Retrait', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2028, 11, 15, 12));
  });
  afterEach(() => vi.useRealTimers());

  it('calcule les gains à retirer, l’impôt, et enregistre la demande', async () => {
    const { RetraitPage } = await import('./RetraitPage');
    const { emptyAccount, markFunded } = await import('../domain/accounts');
    const repo = memoryRepo({
      accounts: [
        markFunded(emptyAccount('trade_republic_pea'), '2026-12-02', 600),
        markFunded(emptyAccount('linxea_spirit_2'), '2026-12-10', 1800),
      ],
      checkins: [
        {
          month: '2028-11-01',
          platformId: 'linxea_spirit_2',
          planned: 120,
          status: 'saute',
          deposited: 0,
          reportedValue: 2000,
        },
      ],
    });
    await repo.validateProfile(completeAnswers({ rhythm: '2ans', rule: 'gains' }));
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <RepoProvider repo={repo}>
          <RetraitPage />
        </RepoProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/C’est le moment de ton retrait \(échéance du 10 décembre 2028\)/)).toBeInTheDocument();
    // Valeur 2 000, versé 1 800 : 200 € de gains, tous retirés.
    expect(await screen.findByDisplayValue('200')).toBe(screen.getByLabelText(/Montant que tu retires/));
    // 10 % de gains dans le retrait : 20 €, soit 3,44 € + 2,56 € d'impôts.
    await user.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.getByText(/194\s€/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Suivant' }));
    expect(screen.getByText(/Rachat partiel/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'J’ai fait la demande' }));
    expect(await screen.findByRole('heading', { name: 'Retrait noté' })).toBeInTheDocument();
    expect(screen.getByText(/Prochain retrait prévu le 10 décembre 2030/)).toBeInTheDocument();
    expect(repo.state.withdrawals[0]).toMatchObject({
      platformId: 'linxea_spirit_2',
      amount: 200,
      valueBefore: 2000,
      gainPart: 20,
    });
  });

  it('ne touche pas au capital quand il n’y a pas de gains', async () => {
    const { RetraitPage } = await import('./RetraitPage');
    const { emptyAccount, markFunded } = await import('../domain/accounts');
    const repo = memoryRepo({
      accounts: [markFunded(emptyAccount('linxea_spirit_2'), '2026-12-10', 1800)],
      checkins: [
        {
          month: '2028-11-01',
          platformId: 'linxea_spirit_2',
          planned: 120,
          status: 'saute',
          deposited: 0,
          reportedValue: 1700,
        },
      ],
    });
    await repo.validateProfile(completeAnswers({ rhythm: '2ans', rule: 'gains' }));
    render(
      <MemoryRouter>
        <RepoProvider repo={repo}>
          <RetraitPage />
        </RepoProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Pas de gains à retirer pour l’instant/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'J’ai fait la demande' })).not.toBeInTheDocument();
  });
});

describe('Ajuster le profil', () => {
  it('montre l’effet sur le plan, puis enregistre profil et plan', async () => {
    const { AjusterPage } = await import('./AjusterPage');
    const { computeAllocation } = await import('../domain/allocation');
    const { emptyAccount, markFunded } = await import('../domain/accounts');
    const answers = completeAnswers({
      monthly: 300,
      initial: 0,
      rhythm: '2ans',
    });
    const repo = memoryRepo({
      accounts: [
        markFunded(emptyAccount('trade_republic_pea'), '2026-12-02', 600),
        markFunded(emptyAccount('linxea_spirit_2'), '2026-12-10', 500),
      ],
    });
    const v = await repo.validateProfile(answers);
    await repo.savePlan(computeAllocation(answers), v);
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <RepoProvider repo={repo}>
          <AjusterPage />
        </RepoProvider>
      </MemoryRouter>,
    );

    const input = await screen.findByLabelText(/Montant mensuel/);
    await user.clear(input);
    await user.type(input, '400');
    expect(await screen.findByText(/passe ton versement programmé de 180\s€ à 240\s€/)).toBeInTheDocument();
    expect(screen.getByText(/passe ton versement programmé de 120\s€ à 160\s€/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Valider ces changements' }));
    expect(screen.getByText('Choisis la raison du changement.')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Mes revenus ont augmenté' }));
    await user.click(screen.getByRole('button', { name: 'Valider ces changements' }));

    expect(await screen.findByRole('heading', { name: 'Profil et plan mis à jour' })).toBeInTheDocument();
    expect(repo.state.profile?.answers.monthly).toBe(400);
    expect(repo.state.plans).toHaveLength(2);
    expect(repo.state.plans.at(-1)?.allocation.monthly).toBe(400);
  });
});
