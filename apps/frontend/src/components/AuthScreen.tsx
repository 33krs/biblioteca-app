import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import AuthLayout from './AuthLayout';
import ErrorNotice from './ErrorNotice';
import PasswordField from './PasswordField';

export default function AuthScreen() {
  const { login, register, forgotPassword } = useAuthStore();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const switched = useRef(false);

  // The control that changed the mode may be gone: continue in the new form.
  useEffect(() => {
    if (switched.current) formRef.current?.querySelector('input')?.focus();
  }, [mode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else if (mode === 'register') {
        await register(email, password, name.trim() || undefined);
      } else {
        await forgotPassword(email);
        setInfo(
          'Si el email existe, te enviamos instrucciones para restablecer la contraseña. ' +
            'Revisa también la carpeta de spam.',
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo salió mal');
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode(next: 'login' | 'register' | 'forgot') {
    switched.current = true;
    setMode(next);
    setError(null);
    setInfo(null);
  }

  return (
    <AuthLayout>
      <h1 className="heading text-[min(2.25rem,11vw)] leading-tight">Mi biblioteca</h1>
      <p className="mb-8 mt-3 text-lg text-soft">
        {mode === 'login' && 'Inicia sesión para ver tu estantería.'}
        {mode === 'register' && 'Crea una cuenta para empezar tu estantería.'}
        {mode === 'forgot' && 'Te enviamos un enlace para elegir una contraseña nueva.'}
      </p>

      <form ref={formRef} onSubmit={submit} className="space-y-5">
        {mode === 'register' && (
          <div>
            <label htmlFor="auth-name" className="label">
              Nombre (opcional)
            </label>
            <input
              id="auth-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              className="field"
            />
          </div>
        )}

        <div>
          <label htmlFor="auth-email" className="label">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="field"
          />
        </div>

        {mode !== 'forgot' && (
          <PasswordField
            label="Contraseña"
            value={password}
            onChange={setPassword}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
        )}

        {error && <ErrorNotice message={error} />}
        <div role="status">{info && <p className="font-medium">{info}</p>}</div>

        <button type="submit" aria-disabled={submitting} className="btn btn-primary w-full">
          {submitting
            ? 'Un momento...'
            : mode === 'login'
            ? 'Entrar'
            : mode === 'register'
            ? 'Crear cuenta'
            : info
            ? 'Reenviar instrucciones'
            : 'Enviar instrucciones'}
        </button>
      </form>

      <div className="mt-5 flex flex-col items-start">
        {mode === 'login' && (
          <button type="button" onClick={() => switchMode('forgot')} className="btn-text">
            ¿Olvidaste tu contraseña?
          </button>
        )}
        <button
          type="button"
          onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
          className="btn-text"
        >
          {mode === 'register' && '¿Ya tienes cuenta? Inicia sesión'}
          {mode === 'forgot' && 'Volver a iniciar sesión'}
          {mode === 'login' && '¿No tienes cuenta? Regístrate'}
        </button>
      </div>
    </AuthLayout>
  );
}
