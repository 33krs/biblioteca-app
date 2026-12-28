import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { beforeEach, afterAll, vi } from 'vitest';
import { uploadsDirectory } from '../src/config/uploads.js';
import { prisma } from '../src/prismaClient.js';

// Tests write and delete covers, so they get their own folder instead of the real one.
vi.mock('../src/config/uploads.js', async () => {
  const { mkdtemp } = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  return { uploadsDirectory: await mkdtemp(path.join(os.tmpdir(), 'biblioteca-uploads-')) };
});

if (!uploadsDirectory.startsWith(tmpdir())) {
  throw new Error('Refusing to run tests against the real uploads folder.');
}

beforeEach(async () => {
  await prisma.userBook.deleteMany();
  await prisma.book.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await rm(uploadsDirectory, { recursive: true, force: true });
  await prisma.$disconnect();
});
