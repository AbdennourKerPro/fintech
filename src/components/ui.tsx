import type { ReactNode } from 'react';

export function ChoiceList<T extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: { value: T; label: string; hint?: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="space-y-2">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={`choice ${selected ? 'choice-selected' : ''}`}
          >
            <span className="font-medium">{o.label}</span>
            {o.hint && <span className="mt-0.5 block text-sm text-stone-500 dark:text-stone-400">{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function MultiChoiceList<T extends string>({
  options,
  values,
  onChange,
}: {
  options: { value: T; label: string }[];
  values: T[];
  onChange: (v: T[]) => void;
}) {
  return (
    <div className="space-y-2">
      {options.map((o) => {
        const selected = values.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            role="checkbox"
            aria-checked={selected}
            onClick={() => onChange(selected ? values.filter((v) => v !== o.value) : [...values, o.value])}
            className={`choice ${selected ? 'choice-selected' : ''}`}
          >
            <span className="font-medium">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function EuroInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  placeholder?: string;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      <div className="relative">
        <input
          className="input pr-10 text-lg"
          inputMode="numeric"
          placeholder={placeholder}
          value={value ?? ''}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '');
            onChange(digits === '' ? undefined : Number(digits));
          }}
        />
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500">€</span>
      </div>
    </label>
  );
}

export function Notice({ level, children }: { level: 'bloquant' | 'attention' | 'info'; children: ReactNode }) {
  const styles = {
    bloquant: 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100',
    attention: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100',
    info: 'border-brand-100 bg-brand-50 text-brand-800 dark:border-brand-800 dark:bg-stone-900 dark:text-brand-100',
  }[level];
  return (
    <div role={level === 'bloquant' ? 'alert' : 'note'} className={`rounded-xl border p-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}

export function Loading() {
  return <p className="pt-10 text-center text-stone-500">Chargement…</p>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card space-y-3">
      <Notice level="bloquant">{message}</Notice>
      {onRetry && (
        <button type="button" className="btn-link" onClick={onRetry}>
          Réessayer
        </button>
      )}
    </div>
  );
}
