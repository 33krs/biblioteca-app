import { fileURLToPath } from 'node:url';

// Where uploaded covers are written and served from. The test setup replaces this
// module with a temporary folder, so test cleanup never touches real files.
export const uploadsDirectory = fileURLToPath(new URL('../../uploads', import.meta.url));
