import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AuthScreen from './AuthScreen';
import { useAuthStore } from '../store/useAuthStore';

vi.mock('../store/useAuthStore');

beforeEach(() => {
  vi.resetAllMocks();
});

function mockStore(overrides: Partial<ReturnType<typeof useAuthStore>>) {
  vi.mocked(useAuthStore).mockReturnValue({
    user: null,
    ready: true,
    error: null,
    hydrate: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    forgotPassword: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  });
}

describe('AuthScreen', () => {
  it('por defecto muestra el formulario de login y llama a login al enviar', async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    mockStore({ login });

    render(<AuthScreen />);

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@test.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByText('Entrar'));

    await waitFor(() => expect(login).toHaveBeenCalledWith('a@test.com', 'password123'));
  });

  it('cambia a registro y llama a register con el nombre', async () => {
    const register = vi.fn().mockResolvedValue(undefined);
    mockStore({ register });

    render(<AuthScreen />);
    fireEvent.click(screen.getByText('¿No tienes cuenta? Regístrate'));

    fireEvent.change(screen.getByLabelText('Nombre (opcional)'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@test.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByText('Crear cuenta'));

    await waitFor(() => expect(register).toHaveBeenCalledWith('a@test.com', 'password123', 'Ana'));
  });

  it('permite registrarse sin nombre: no envía un texto vacío, que la API rechaza', async () => {
    const register = vi.fn().mockResolvedValue(undefined);
    mockStore({ register });

    render(<AuthScreen />);
    fireEvent.click(screen.getByText('¿No tienes cuenta? Regístrate'));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@test.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByText('Crear cuenta'));

    await waitFor(() =>
      expect(register).toHaveBeenCalledWith('a@test.com', 'password123', undefined),
    );
  });

  it('muestra el mensaje de error si login falla', async () => {
    const login = vi.fn().mockRejectedValue(new Error('Email o contraseña incorrectos'));
    mockStore({ login });

    render(<AuthScreen />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@test.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'mala-clave' } });
    fireEvent.click(screen.getByText('Entrar'));

    expect(await screen.findByText('Email o contraseña incorrectos')).toBeTruthy();
  });

  it('cambia a "olvidé mi contraseña" y llama a forgotPassword con el email', async () => {
    const forgotPassword = vi.fn().mockResolvedValue(undefined);
    mockStore({ forgotPassword });

    render(<AuthScreen />);
    fireEvent.click(screen.getByText('¿Olvidaste tu contraseña?'));

    expect(screen.queryByLabelText('Contraseña')).toBeNull();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@test.com' } });
    fireEvent.click(screen.getByText('Enviar instrucciones'));

    await waitFor(() => expect(forgotPassword).toHaveBeenCalledWith('a@test.com'));
    expect(await screen.findByText(/Si el email existe/)).toBeTruthy();
    expect(screen.getByText(/restablecer la contraseña.*spam/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reenviar instrucciones' })).toBeTruthy();
  });

  it('al cambiar de modo lleva el foco al primer campo', () => {
    mockStore({});
    render(<AuthScreen />);

    fireEvent.click(screen.getByText('¿Olvidaste tu contraseña?'));

    expect(document.activeElement).toBe(screen.getByLabelText('Email'));
  });

  it('mientras envía no deshabilita el botón (perdería el foco) ni envía dos veces', () => {
    const login = vi.fn().mockReturnValue(new Promise(() => {}));
    mockStore({ login });
    render(<AuthScreen />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@test.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'password123' } });

    fireEvent.click(screen.getByText('Entrar'));
    const button = screen.getByText('Un momento...') as HTMLButtonElement;
    fireEvent.click(button);

    expect(button.disabled).toBe(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(login).toHaveBeenCalledTimes(1);
  });

  it('vuelve al login desde "olvidé mi contraseña"', () => {
    mockStore({});

    render(<AuthScreen />);
    fireEvent.click(screen.getByText('¿Olvidaste tu contraseña?'));
    fireEvent.click(screen.getByText('Volver a iniciar sesión'));

    expect(screen.getByLabelText('Contraseña')).toBeTruthy();
  });
});
