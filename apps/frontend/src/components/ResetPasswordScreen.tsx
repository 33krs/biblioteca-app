import { useState } from 'react';
import * as authApi from '../lib/auth';
import AuthLayout from './AuthLayout';
import ErrorNotice from './ErrorNotice';
import PasswordField from './PasswordField';

export default function ResetPasswordScreen({
  token,
  onDone,
}: {
  token: string;
  onDone: () => void;
}) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await authApi.resetPassword(token, password);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo salió mal');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <h1 className="heading text-[min(2.25rem,11vw)] leading-tight">Mi biblioteca</h1>
      {success ? (
        <>
          <p role="status" className="mb-8 mt-3 text-lg">
            Tu contraseña se actualizó correctamente.
          </p>
          <button type="button" onClick={onDone} className="btn btn-primary w-full">
            Ir a iniciar sesión
          </button>
        </>
      ) : (
        <>
          <p className="mb-8 mt-3 text-lg text-soft">Elige una contraseña nueva.</p>
          <form onSubmit={submit} className="space-y-5">
            <PasswordField
              label="Contraseña nueva"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
            />
            {error && <ErrorNotice message={error} />}
            <button type="submit" aria-disabled={submitting} className="btn btn-primary w-full">
              {submitting ? 'Un momento...' : 'Guardar contraseña'}
            </button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
