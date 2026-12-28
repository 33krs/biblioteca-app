import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

describe('uploads folder', () => {
  it('is the backend uploads folder outside tests', async () => {
    const actual = await vi.importActual<{ uploadsDirectory: string }>('../src/config/uploads.js');

    expect(actual.uploadsDirectory).toBe(fileURLToPath(new URL('../uploads', import.meta.url)));
  });
});
