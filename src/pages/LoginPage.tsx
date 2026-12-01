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
    <div className="flex min-h-[78vh] flex-col justify-center space-y-6">
      <div className="space-y-3">
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden>
          <circle cx="32" cy="32" r="24" fill="none" stroke="#a490c2" strokeOpacity="0.5" strokeWidth="1.5" />
          <circle cx="32" cy="8" r="5" fill="#e6e6fa" />
          <circle cx="53" cy="44" r="3" fill="#a490c2" />
          <circle cx="13" cy="46" r="2" fill="#7a6a99" />
        </svg>
        <p className="font-display text-[2.6rem] font-semibold leading-none text-stone-50">Fin</p>
        <h1 className="text-stone-300">Connexion</h1>
        <p className="break-words text-[15px] text-stone-400">
          {step === 'email' ? "Pas de mot de passe : on t'envoie un code par e-mail." : `Saisis le code reçu sur ${email}.`}
        </p>
      </div>

      {step === 'email' ? (
        <form key="email" onSubmit={onSendCode} aria-busy={busy} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-[15px] text-stone-300">Adresse e-mail</span>
            <input ref={field} className="input" type="email" autoComplete="email" required readOnly={busy} value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button type="submit" className="btn-primary" disabled={busy || !email}>
            {busy ? 'Envoi…' : 'Recevoir un code'}
          </button>
        </form>
      ) : (
        <form key="code" onSubmit={onVerify} aria-busy={busy} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-[15px] text-stone-300">Code reçu par e-mail</span>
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
        <p role="alert" className="rounded-xl bg-red-950 p-3 text-sm text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}
