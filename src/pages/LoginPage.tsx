import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../lib/auth';

type Step = 'email' | 'code';

export function LoginPage() {
  const { sendCode, verifyCode } = useAuth();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const hasRequestedCode = useRef(false);

  useEffect(() => {
    if (hasRequestedCode.current) field.current?.focus();
  }, [step]);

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
      hasRequestedCode.current = true;
      setStep('code');
    });
  }

  function onVerify(e: FormEvent) {
    e.preventDefault();
    void run(() => verifyCode(email.trim(), code.trim()));
  }

  return (
    <section className="login-screen" data-enter aria-labelledby="login-intro">
      <div className="wrap login-layout">
        <div className="login-intro">
          <h1 id="login-intro">Ton plan d’investissement</h1>
          <p className="mt-3 max-w-[34ch] text-body sm:text-lg">
            Prépare ta répartition et retrouve tes 12 derniers mois de versements.
          </p>
        </div>

        <div className="surface space-y-5">
          <div>
            <h2 id="login-title" className="text-[1.65rem] font-medium tracking-tight">Connexion</h2>
            <p className="mt-1 break-words text-[15px] text-muted">
              {step === 'email' ? "Connecte-toi avec un code reçu par e-mail." : `Saisis le code reçu sur ${email}.`}
            </p>
          </div>

          {step === 'email' ? (
            <form key="email" onSubmit={onSendCode} aria-labelledby="login-title" aria-busy={busy} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-[15px] text-body">Adresse e-mail</span>
                <input ref={field} className="input" type="email" autoComplete="email" required readOnly={busy} value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <button type="submit" className="btn-primary" disabled={busy || !email}>
                {busy ? 'Envoi…' : 'Recevoir un code'}
              </button>
            </form>
          ) : (
            <form key="code" onSubmit={onVerify} aria-labelledby="login-title" aria-busy={busy} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-[15px] text-body">Code reçu par e-mail</span>
                <input
                  ref={field}
                  className="input tracking-[0.3em]"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]*"
                  maxLength={10}
                  required
                  readOnly={busy}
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
                disabled={busy}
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
            <p role="alert" className="notice border-red-200 bg-red-50 text-red-900">
              {error}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
