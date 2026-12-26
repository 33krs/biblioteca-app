import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
}

export default function PasswordField({ label, value, onChange, autoComplete }: Props) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const Icon = visible ? EyeOff : Eye;

  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required
          minLength={8}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-describedby={autoComplete === 'new-password' ? `${id}-hint` : undefined}
          className="field pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar lo escrito' : 'Mostrar lo escrito'}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-soft hover:text-ink focus-visible:-outline-offset-4"
        >
          <Icon size={20} aria-hidden="true" />
        </button>
      </div>
      {autoComplete === 'new-password' && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-soft">
          Al menos 8 caracteres.
        </p>
      )}
    </div>
  );
}
