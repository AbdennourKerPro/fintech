import { useState, type FormEvent } from 'react';
import { useAuth } from '../lib/auth';

type Step = 'email' | 'code';

export function LoginPage() {
  const { sendCode, verifyCode } = useAuth();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  }

  function onSendCode(e: FormEvent) {
    e.preventDefault();
    void run(async () => {
      await sendCode(email.trim());
      setStep('code');
    });
  }

  function onVerify(e: FormEvent) {
    e.preventDefault();
    void run(() => verifyCode(email.trim(), code.trim()));
  }

  return (
    <div className="card mt-6 space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Connexion</h1>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {step === 'email'
            ? "Pas de mot de passe : on t'envoie un code par e-mail."
            : `Saisis le code reçu sur ${email}.`}
        </p>
      </div>

      {step === 'email' ? (
        <form onSubmit={onSendCode} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Adresse e-mail</span>
            <input
              className="input"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <button type="submit" className="btn-primary" disabled={busy || !email}>
            {busy ? 'Envoi…' : 'Recevoir un code'}
          </button>
        </form>
      ) : (
        <form onSubmit={onVerify} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Code reçu par e-mail</span>
            <input
              className="input tracking-[0.3em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={10}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <button type="submit" className="btn-primary" disabled={busy || code.length < 6}>
            {busy ? 'Vérification…' : 'Se connecter'}
          </button>
          <button
            type="button"
            className="btn-link"
            onClick={() => {
              setStep('email');
              setCode('');
              setError(null);
            }}
          >
            Changer d'adresse ou redemander un code
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}
