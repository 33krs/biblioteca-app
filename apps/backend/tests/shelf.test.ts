import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readdir, rm, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/prismaClient.js';

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return { ...actual, unlink: vi.fn(actual.unlink) };
});

const app = createApp();

// One-shot hook that runs right before the next shelf item is deleted.
let beforeShelfDelete: (() => Promise<void>) | null = null;
prisma.$use(async (params, next) => {
  if (params.model === 'UserBook' && params.action === 'delete' && beforeShelfDelete) {
    const hook = beforeShelfDelete;
    beforeShelfDelete = null;
    await hook();
  }
  return next(params);
});
const uploadsDirectory = fileURLToPath(new URL('../uploads', import.meta.url));
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff, 0xdb]);

let cookies: string[];
let csrfToken: string;

beforeEach(async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email: 'owner@test.com', password: 'password123' });
  cookies = res.headers['set-cookie'];
  const csrfCookie = cookies.find((cookie) => cookie.startsWith('biblioteca.csrf='));
  if (!csrfCookie) throw new Error('CSRF cookie was not set');
  csrfToken = decodeURIComponent(csrfCookie.split(';', 1)[0].split('=').slice(1).join('='));
});

afterEach(async () => {
  beforeShelfDelete = null;
  const entries = await readdir(uploadsDirectory);
  await Promise.all(
    entries
      .filter((entry) => entry !== '.gitkeep')
      .map((entry) => rm(path.join(uploadsDirectory, entry), { force: true })),
  );
});

function auth<T extends request.Test>(req: T, csrf = false): T {
  req.set('Cookie', cookies);
  if (csrf) req.set('X-CSRF-Token', csrfToken);
  return req;
}

describe('rutas de /api/shelf sin autenticación', () => {
  it('responden 401', async () => {
    const res = await request(app).get('/api/shelf');
    expect(res.status).toBe(401);
  });

  it.each([
    ['POST', '/api/shelf'],
    ['PATCH', '/api/shelf/missing-id'],
    ['DELETE', '/api/shelf/missing-id'],
  ])('responde 401 para %s %s', async (method, path) => {
    const routeRequest =
      method === 'POST'
        ? request(app).post(path)
        : method === 'PATCH'
        ? request(app).patch(path)
        : request(app).delete(path);
    const res = await routeRequest;

    expect(res.status).toBe(401);
  });
});

describe('GET /api/shelf', () => {
  it('empieza vacío', async () => {
    const res = await auth(request(app).get('/api/shelf'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('POST /api/shelf', () => {
  it('rechaza solicitudes autenticadas sin token CSRF', async () => {
    const res = await auth(request(app).post('/api/shelf')).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });
    expect(res.status).toBe(403);
  });

  it('crea el libro y la relación con el usuario', async () => {
    const res = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('TO_READ');
    expect(res.body.book).toMatchObject({ title: 'Dune', author: 'Frank Herbert' });

    const shelf = await auth(request(app).get('/api/shelf'));
    expect(shelf.body).toHaveLength(1);
  });

  it('responde 400 si falta título o autor', async () => {
    const res = await auth(request(app).post('/api/shelf'), true).send({ title: 'Solo título' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('es idempotente: añadir el mismo libro dos veces no lo duplica', async () => {
    await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });
    const second = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });

    expect(second.status).toBe(201);

    const shelf = await auth(request(app).get('/api/shelf'));
    expect(shelf.body).toHaveLength(1);
  });

  it('guarda sin ISBN un libro cuyo ISBN ya pertenece a otro título', async () => {
    const isbn = '9788437604572';
    const first = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Rayuela',
      author: 'Julio Cortázar',
      isbn,
    });

    const res = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Rayuela (edición anotada)',
      author: 'Julio Cortázar',
      isbn,
    });

    expect(res.status).toBe(201);
    expect(res.body.book).toMatchObject({
      title: 'Rayuela (edición anotada)',
      author: 'Julio Cortázar',
      isbn: null,
    });
    expect(await prisma.book.findUnique({ where: { isbn } })).toMatchObject({
      id: first.body.book.id,
      title: 'Rayuela',
    });

    const shelf = await auth(request(app).get('/api/shelf'));
    expect(shelf.body).toHaveLength(2);
  });

  it('guarda los dos libros cuando comparten un ISBN y se añaden a la vez', async () => {
    const isbn = '9788437604572';
    const responses = await Promise.all(
      ['Rayuela', 'Bestiario'].map((title) =>
        auth(request(app).post('/api/shelf'), true).send({ title, author: 'Julio Cortázar', isbn }),
      ),
    );

    expect(responses.map((response) => response.status)).toEqual([201, 201]);
    expect(await prisma.book.count()).toBe(2);
    expect(await prisma.book.count({ where: { isbn } })).toBe(1);
  });

  it('reutiliza el libro cuando coinciden título, autor e ISBN', async () => {
    const book = { title: 'Rayuela', author: 'Julio Cortázar', isbn: '9788437604572' };

    const first = await auth(request(app).post('/api/shelf'), true).send(book);
    const second = await auth(request(app).post('/api/shelf'), true).send(book);

    expect(second.status).toBe(201);
    expect(second.body.id).toBe(first.body.id);
    expect(second.body.book.isbn).toBe(book.isbn);
  });

  it('dos usuarios distintos pueden tener el mismo libro en su estantería', async () => {
    await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });

    const other = await request(app)
      .post('/api/auth/register')
      .send({ email: 'other@test.com', password: 'password123' });
    const res = await request(app)
      .post('/api/shelf')
      .set('Cookie', other.headers['set-cookie'])
      .set(
        'X-CSRF-Token',
        decodeURIComponent(
          other.headers['set-cookie']
            .find((cookie: string) => cookie.startsWith('biblioteca.csrf='))
            .split(';', 1)[0]
            .split('=')
            .slice(1)
            .join('='),
        ),
      )
      .send({ title: 'Dune', author: 'Frank Herbert' });

    expect(res.status).toBe(201);
    expect(res.body.userId).toBe(other.body.user.id);
  });
});

describe('PATCH /api/shelf/:id', () => {
  it('actualiza estado, valoración, reseña y notas', async () => {
    const created = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });

    const res = await auth(request(app).patch(`/api/shelf/${created.body.id}`), true).send({
      status: 'READ',
      rating: 5,
      review: 'Excelente',
      notes: 'Releer',
    });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'READ',
      rating: 5,
      review: 'Excelente',
      notes: 'Releer',
    });
  });

  it('responde 404 si el userBook es de otro usuario', async () => {
    const created = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });

    const other = await request(app)
      .post('/api/auth/register')
      .send({ email: 'other@test.com', password: 'password123' });

    const res = await request(app)
      .patch(`/api/shelf/${created.body.id}`)
      .set('Cookie', other.headers['set-cookie'])
      .set(
        'X-CSRF-Token',
        decodeURIComponent(
          other.headers['set-cookie']
            .find((cookie: string) => cookie.startsWith('biblioteca.csrf='))
            .split(';', 1)[0]
            .split('=')
            .slice(1)
            .join('='),
        ),
      )
      .send({ status: 'READ' });

    expect(res.status).toBe(404);
  });

  it('rechaza una valoración fuera del rango permitido', async () => {
    const created = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });

    const res = await auth(request(app).patch(`/api/shelf/${created.body.id}`), true).send({
      rating: 6,
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details).toEqual(expect.any(Array));
  });

  it('rechaza una actualización sin campos', async () => {
    const created = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });

    const res = await auth(request(app).patch(`/api/shelf/${created.body.id}`), true).send({});

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rechaza un estado de lectura desconocido', async () => {
    const created = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });

    const res = await auth(request(app).patch(`/api/shelf/${created.body.id}`), true).send({
      status: 'UNKNOWN',
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});

describe('DELETE /api/shelf/:id', () => {
  it('elimina el libro de la estantería', async () => {
    const created = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });

    const del = await auth(request(app).delete(`/api/shelf/${created.body.id}`), true);
    expect(del.status).toBe(204);

    const shelf = await auth(request(app).get('/api/shelf'));
    expect(shelf.body).toEqual([]);
  });

  it('responde 404 si el userBook es de otro usuario', async () => {
    const created = await auth(request(app).post('/api/shelf'), true).send({
      title: 'Dune',
      author: 'Frank Herbert',
    });

    const other = await request(app)
      .post('/api/auth/register')
      .send({ email: 'other@test.com', password: 'password123' });

    const otherCookies = other.headers['set-cookie'];
    const otherCsrfCookie = otherCookies.find((cookie: string) =>
      cookie.startsWith('biblioteca.csrf='),
    );
    if (!otherCsrfCookie) throw new Error('CSRF cookie was not set');
    const otherCsrfToken = decodeURIComponent(
      otherCsrfCookie.split(';', 1)[0].split('=').slice(1).join('='),
    );
    const res = await request(app)
      .delete(`/api/shelf/${created.body.id}`)
      .set('Cookie', otherCookies)
      .set('X-CSRF-Token', otherCsrfToken);

    expect(res.status).toBe(404);
  });
});

describe('POST /api/shelf/:id/cover', () => {
  async function createShelfItem(title = 'Dune') {
    return auth(request(app).post('/api/shelf'), true)
      .send({ title, author: 'Frank Herbert' })
      .then((response) => response.body);
  }

  async function uploadCover(id: string, file: Buffer, filename: string) {
    return auth(request(app).post(`/api/shelf/${id}/cover`), true).attach('cover', file, filename);
  }

  async function uploadedFiles() {
    return (await readdir(uploadsDirectory)).filter((entry) => entry !== '.gitkeep');
  }

  it('accepts a PNG by signature and assigns a UUID filename with its server-controlled extension', async () => {
    const item = await createShelfItem();

    const res = await uploadCover(item.id, PNG_SIGNATURE, 'untrusted-name.txt');

    expect(res.status).toBe(200);
    expect(res.body.customCoverUrl).toMatch(
      /^\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/,
    );
    expect(await uploadedFiles()).toEqual([res.body.customCoverUrl.replace('/uploads/', '')]);
  });

  it('rejects files without an allowed image signature and removes them', async () => {
    const item = await createShelfItem();

    const res = await uploadCover(item.id, Buffer.from('not an image'), 'cover.png');

    expect(res.status).toBe(400);
    expect(await uploadedFiles()).toEqual([]);
  });

  it('rejects uploads larger than 5 MiB and leaves no file behind', async () => {
    const item = await createShelfItem();
    const oversizedPng = Buffer.concat([PNG_SIGNATURE, Buffer.alloc(5 * 1024 * 1024)]);

    const res = await uploadCover(item.id, oversizedPng, 'cover.png');

    expect(res.status).toBe(413);
    expect(await uploadedFiles()).toEqual([]);
  });

  it('removes a saved upload when the requested shelf item is not owned', async () => {
    const res = await uploadCover('missing-id', JPEG_SIGNATURE, 'cover.jpg');

    expect(res.status).toBe(404);
    expect(await uploadedFiles()).toEqual([]);
  });

  it('deletes the previous server-owned cover only after its replacement succeeds', async () => {
    const item = await createShelfItem();
    const firstUpload = await uploadCover(item.id, PNG_SIGNATURE, 'first-cover.png');
    expect(firstUpload.status).toBe(200);

    const res = await uploadCover(item.id, JPEG_SIGNATURE, 'cover.png');

    expect(res.status).toBe(200);
    expect(await uploadedFiles()).toEqual([res.body.customCoverUrl.replace('/uploads/', '')]);
  });

  it('returns the committed replacement when deleting the previous cover fails', async () => {
    const item = await createShelfItem();
    const firstUpload = await uploadCover(item.id, PNG_SIGNATURE, 'first-cover.png');
    expect(firstUpload.status).toBe(200);
    const previousCoverUrl = firstUpload.body.customCoverUrl;
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(unlink).mockRejectedValueOnce(
      Object.assign(new Error('sensitive filesystem path'), { code: 'EACCES' }),
    );

    const replacement = await uploadCover(item.id, JPEG_SIGNATURE, 'replacement-cover.jpg');
    const shelf = await auth(request(app).get('/api/shelf'));
    const committedItem = shelf.body.find((entry: { id: string }) => entry.id === item.id);

    expect(replacement.status).toBe(200);
    expect(replacement.body.customCoverUrl).not.toBe(previousCoverUrl);
    expect(committedItem.customCoverUrl).toBe(replacement.body.customCoverUrl);
    expect(errorLog).toHaveBeenCalledWith(
      expect.stringContaining('"event":"cover_cleanup_failed"'),
    );
    expect(errorLog.mock.calls.flat().join(' ')).not.toContain('sensitive filesystem path');
    errorLog.mockRestore();
  });

  it('rejects client-supplied upload URLs and preserves another shelf item cover', async () => {
    const firstItem = await createShelfItem('Dune');
    const secondItem = await createShelfItem('Foundation');
    const firstUpload = await uploadCover(firstItem.id, PNG_SIGNATURE, 'first-cover.png');
    expect(firstUpload.status).toBe(200);

    const patch = await auth(request(app).patch(`/api/shelf/${secondItem.id}`), true).send({
      customCoverUrl: firstUpload.body.customCoverUrl,
    });
    expect(patch.status).toBe(400);

    const secondUpload = await uploadCover(secondItem.id, JPEG_SIGNATURE, 'second-cover.jpg');
    expect(secondUpload.status).toBe(200);
    expect(await uploadedFiles()).toEqual(
      [firstUpload.body.customCoverUrl, secondUpload.body.customCoverUrl]
        .map((url) => url.replace('/uploads/', ''))
        .sort(),
    );
  });

  it('quita la portada personalizada, borra su archivo y conserva el resto de los datos', async () => {
    const item = await createShelfItem();
    await uploadCover(item.id, PNG_SIGNATURE, 'cover.png');
    await auth(request(app).patch(`/api/shelf/${item.id}`), true).send({ review: 'Muy bueno' });

    const res = await auth(request(app).patch(`/api/shelf/${item.id}`), true).send({
      customCoverUrl: null,
    });

    expect(res.status).toBe(200);
    expect(res.body.customCoverUrl).toBeNull();
    expect(res.body.review).toBe('Muy bueno');
    expect(await uploadedFiles()).toEqual([]);
    const shelf = await auth(request(app).get('/api/shelf'));
    expect(shelf.body[0].customCoverUrl).toBeNull();
  });

  it('al eliminar un libro borra su portada y conserva las de otros', async () => {
    const deletedItem = await createShelfItem('Dune');
    const keptItem = await createShelfItem('Foundation');
    await uploadCover(deletedItem.id, PNG_SIGNATURE, 'deleted-cover.png');
    const keptUpload = await uploadCover(keptItem.id, JPEG_SIGNATURE, 'kept-cover.jpg');

    const res = await auth(request(app).delete(`/api/shelf/${deletedItem.id}`), true);

    expect(res.status).toBe(204);
    expect(await uploadedFiles()).toEqual([
      keptUpload.body.customCoverUrl.replace('/uploads/', ''),
    ]);
  });

  it('confirma que eliminó el libro aunque falle el borrado de la portada', async () => {
    const item = await createShelfItem();
    await uploadCover(item.id, PNG_SIGNATURE, 'cover.png');
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(unlink).mockRejectedValueOnce(
      Object.assign(new Error('sensitive filesystem path'), { code: 'EACCES' }),
    );

    const res = await auth(request(app).delete(`/api/shelf/${item.id}`), true);
    const shelf = await auth(request(app).get('/api/shelf'));

    expect(res.status).toBe(204);
    expect(shelf.body).toEqual([]);
    expect(errorLog).toHaveBeenCalledWith(
      expect.stringContaining('"event":"cover_cleanup_failed"'),
    );
    expect(errorLog.mock.calls.flat().join(' ')).not.toContain('sensitive filesystem path');
    errorLog.mockRestore();
  });

  it('borra también una portada subida mientras se eliminaba el libro', async () => {
    const item = await createShelfItem();
    await uploadCover(item.id, PNG_SIGNATURE, 'first-cover.png');
    let uploadStatus = 0;
    beforeShelfDelete = async () => {
      uploadStatus = (await uploadCover(item.id, JPEG_SIGNATURE, 'late-cover.jpg')).status;
    };

    const res = await auth(request(app).delete(`/api/shelf/${item.id}`), true);

    expect(uploadStatus).toBe(200);
    expect(res.status).toBe(204);
    expect(await uploadedFiles()).toEqual([]);
  });

  it('un DELETE rechazado o fallido conserva la portada', async () => {
    const item = await createShelfItem();
    const upload = await uploadCover(item.id, PNG_SIGNATURE, 'cover.png');
    const other = await request(app)
      .post('/api/auth/register')
      .send({ email: 'other@test.com', password: 'password123' });
    const otherCookies = other.headers['set-cookie'] as unknown as string[];
    const otherCsrf = decodeURIComponent(
      otherCookies
        .find((cookie) => cookie.startsWith('biblioteca.csrf='))!
        .split(';', 1)[0]
        .split('=')
        .slice(1)
        .join('='),
    );
    const url = `/api/shelf/${item.id}`;
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const anonymous = await request(app).delete(url);
    const withoutCsrf = await auth(request(app).delete(url));
    const foreign = await request(app)
      .delete(url)
      .set('Cookie', otherCookies)
      .set('X-CSRF-Token', otherCsrf);
    beforeShelfDelete = async () => {
      throw new Error('database unavailable');
    };
    const databaseFailure = await auth(request(app).delete(url), true);

    expect([anonymous, withoutCsrf, foreign, databaseFailure].map((res) => res.status)).toEqual([
      401, 403, 404, 500,
    ]);
    expect(await uploadedFiles()).toEqual([upload.body.customCoverUrl.replace('/uploads/', '')]);
    errorLog.mockRestore();
  });

  it('eliminar sin portada o con el archivo ya ausente responde 204 sin errores', async () => {
    const withoutCover = await createShelfItem('Dune');
    const missingFile = await createShelfItem('Foundation');
    const upload = await uploadCover(missingFile.id, PNG_SIGNATURE, 'cover.png');
    await rm(path.join(uploadsDirectory, upload.body.customCoverUrl.replace('/uploads/', '')));
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    for (const item of [withoutCover, missingFile]) {
      const res = await auth(request(app).delete(`/api/shelf/${item.id}`), true);
      expect(res.status).toBe(204);
    }

    expect(errorLog).not.toHaveBeenCalled();
    errorLog.mockRestore();
  });

  it('actualizar otros campos no toca la portada personalizada', async () => {
    const item = await createShelfItem();
    const upload = await uploadCover(item.id, PNG_SIGNATURE, 'cover.png');

    const res = await auth(request(app).patch(`/api/shelf/${item.id}`), true).send({
      status: 'READ',
    });

    expect(res.body.customCoverUrl).toBe(upload.body.customCoverUrl);
    expect(await uploadedFiles()).toHaveLength(1);
  });

  it('confirma que quitó la portada aunque falle el borrado del archivo', async () => {
    const item = await createShelfItem();
    await uploadCover(item.id, PNG_SIGNATURE, 'cover.png');
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(unlink).mockRejectedValueOnce(
      Object.assign(new Error('sensitive filesystem path'), { code: 'EACCES' }),
    );

    const res = await auth(request(app).patch(`/api/shelf/${item.id}`), true).send({
      customCoverUrl: null,
    });

    expect(res.status).toBe(200);
    expect(res.body.customCoverUrl).toBeNull();
    expect(errorLog).toHaveBeenCalledWith(
      expect.stringContaining('"event":"cover_cleanup_failed"'),
    );
    errorLog.mockRestore();
  });

  it('quitar una portada no afecta a los otros libros y se puede repetir', async () => {
    const item = await createShelfItem('Dune');
    const other = await createShelfItem('Foundation');
    await uploadCover(item.id, PNG_SIGNATURE, 'cover.png');
    const otherCover = await uploadCover(other.id, JPEG_SIGNATURE, 'cover.jpg');
    const clear = () =>
      auth(request(app).patch(`/api/shelf/${item.id}`), true).send({ customCoverUrl: null });

    expect((await clear()).status).toBe(200);
    expect((await clear()).status).toBe(200);

    expect(await uploadedFiles()).toEqual([
      otherCover.body.customCoverUrl.replace('/uploads/', ''),
    ]);
  });
});
