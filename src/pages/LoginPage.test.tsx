import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginPage } from './LoginPage';

const sendCode = vi.fn();
const verifyCode = vi.fn();

vi.mock('../lib/auth', () => ({
  useAuth: () => ({ session: null, sendCode, verifyCode, signOut: vi.fn() }),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    sendCode.mockReset();
    verifyCode.mockReset();
  });

  it('envoie le code puis le vérifie', async () => {
    sendCode.mockResolvedValue(undefined);
    verifyCode.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText('Adresse e-mail'), 'moi@exemple.fr');
    await user.click(screen.getByRole('button', { name: 'Recevoir un code' }));
    expect(sendCode).toHaveBeenCalledWith('moi@exemple.fr');

    const codeInput = await screen.findByLabelText('Code reçu par e-mail');
    expect(codeInput).toHaveFocus();
    await user.type(codeInput, '12a3456');
    expect(codeInput).toHaveValue('123456');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(verifyCode).toHaveBeenCalledWith('moi@exemple.fr', '123456');
    await user.click(screen.getByRole('button', { name: /Changer d'adresse/ }));
    expect(screen.getByLabelText('Adresse e-mail')).toHaveFocus();
  });

  it("affiche l'erreur en français", async () => {
    sendCode.mockRejectedValue(new Error("Cette adresse n'est pas autorisée à se connecter."));
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText('Adresse e-mail'), 'autre@exemple.fr');
    await user.click(screen.getByRole('button', { name: 'Recevoir un code' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('pas autorisée');
    expect(screen.queryByLabelText('Code reçu par e-mail')).not.toBeInTheDocument();
  });
});
