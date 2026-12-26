import { afterEach, describe, expect, it, vi } from 'vitest';
import { deleteShelfItem, fetchShelf, searchBooks } from './api';
import { login } from './auth';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchShelf', () => {
  it('preserves the server request ID in a recoverable API error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'Servicio no disponible', code: 'UPSTREAM_ERROR' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'req-123' },
        }),
      ),
    );

    await expect(fetchShelf()).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Servicio no disponible',
      code: 'UPSTREAM_ERROR',
      requestId: 'req-123',
    });
  });

  it.each([
    ['array', []],
    ['primitive', 'not-an-object'],
    ['malformed fields', { error: { message: 'bad' }, code: 42, requestId: false }],
  ])('falls back safely for %s error payloads', async (_description, body) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(body), {
          status: 500,
          headers: { 'Content-Type': 'application/json', 'X-Request-ID': 'header-req' },
        }),
      ),
    );

    await expect(fetchShelf()).rejects.toMatchObject({
      name: 'ApiError',
      message: 'No se pudo cargar la estantería',
      code: null,
      requestId: 'header-req',
    });
  });
});

describe('mutaciones autenticadas', () => {
  it('envían la cookie de sesión y el token CSRF', async () => {
    document.cookie = 'biblioteca.csrf=token-value; Path=/';
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await deleteShelfItem('ub1');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/shelf/ub1');
    expect(init.credentials).toBe('include');
    expect(init.headers.get('X-CSRF-Token')).toBe('token-value');
  });
});

describe('sin conexión con el servidor', () => {
  it.each([
    ['la estantería', () => fetchShelf()],
    ['el inicio de sesión', () => login('a@test.com', 'password123')],
  ])('%s explica el problema en español', async (_name, request) => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(request()).rejects.toThrow(
      'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.',
    );
  });

  it('una búsqueda cancelada conserva su AbortError', async () => {
    const abort = new DOMException('Aborted', 'AbortError');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abort));

    await expect(searchBooks('Dune')).rejects.toBe(abort);
  });
});
