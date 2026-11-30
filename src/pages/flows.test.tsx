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
    const repo = memoryRepo({ profile: draft(completeAnswers({ scenarios: [undefined, undefined, undefined] }), 9) });
    renderAt('/profil/questionnaire', repo);
    // L'étape « risque » (6) est la première incomplète.
    expect(await screen.findByText('Étape 6 sur 9')).toBeInTheDocument();
  });

  it('valide la fiche puis affiche le plan', async () => {
    const repo = memoryRepo({ profile: draft(completeAnswers(), 10) });
    const user = userEvent.setup();
    renderAt('/profil/questionnaire?etape=10', repo);

    await user.click(await screen.findByRole('button', { name: "C'est bien moi" }));
    expect(await screen.findByRole('heading', { name: 'Ton plan' })).toBeInTheDocument();
    expect(repo.state.profile?.status).toBe('validated');
    expect(repo.state.versions).toHaveLength(1);
  });
});

describe('Plan', () => {
  it('propose 40/60 pour des retraits tous les 2 ans et enregistre le réglage', async () => {
    const repo = memoryRepo({ profile: { ...draft(completeAnswers()), status: 'validated' } });
    await repo.validateProfile(completeAnswers());
    const user = userEvent.setup();
    renderAt('/plan', repo);

    const slider = await screen.findByRole('slider', { name: 'Part de la poche retraits' });
    expect(slider).toHaveValue('40');
    expect(screen.getByText('80 €')).toBeInTheDocument();
    expect(screen.getByText('120 €')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Assurance-vie : Lucya Cardif' })).toBeInTheDocument(); // 80 € par mois : sous le minimum de Linxea
    expect(screen.getByRole('heading', { name: 'PEA : Trade Republic' })).toBeInTheDocument();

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
    const headings = await screen.findAllByRole('heading', { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual(['1. PEA chez Trade Republic', '2. Assurance-vie chez Linxea Spirit 2']);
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

    await user.click(await screen.findByRole('checkbox', { name: /Installe l’application/ }));
    expect(repo.state.accounts[0]).toMatchObject({ status: 'en_cours', doneSteps: ['tr-app'] });

    await user.click(screen.getByRole('button', { name: "J'ai envoyé mon dossier" }));
    await user.click(await screen.findByRole('button', { name: 'Mon compte est validé' }));
    expect(repo.state.accounts[0].status).toBe('ouvert');

    expect(screen.getByText('600 €')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Montant versé/), '50');
    await user.click(screen.getByRole('button', { name: 'Premier versement fait' }));
    expect(await screen.findByText(/Ton PEA aura 5 ans le/)).toBeInTheDocument();
    expect(repo.state.accounts[0]).toMatchObject({ status: 'alimente', firstDeposit: 50 });
    // Le premier achat s'affiche avec le montant du plan.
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
    const repo = memoryRepo({ accounts: [markFunded(emptyAccount('trade_republic_pea'), '2026-12-02', 600)] });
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
    expect(await screen.findByText(/180 € versés sur 180 € prévus/)).toBeInTheDocument();
    expect(repo.state.checkins[0]).toMatchObject({ platformId: 'trade_republic_pea', status: 'fait', deposited: 180 });

    await user.selectOptions(screen.getByRole('combobox'), '12');
    expect(repo.state.settings.reminderDay).toBe(12);
  });
});
