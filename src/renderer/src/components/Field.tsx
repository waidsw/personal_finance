import type { InputHTMLAttributes, ReactNode } from 'react';

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}): React.JSX.Element {
  return (
    <div className="form-group">
      <label className="form-group__label">{label}</label>
      {children}
      {error ? (
        <p className="field-hint field-hint--error">{error}</p>
      ) : hint ? (
        <p className="form-group__hint">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>): React.JSX.Element {
  return <input className="input" {...props} />;
}
