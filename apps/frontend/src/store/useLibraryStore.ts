import { create } from 'zustand';
import type { UserBook, ReadingStatus, NewBookPayload } from '../types';
import { ApiError } from '../lib/api';
import * as api from '../lib/api';

interface RecoverableError {
  message: string;
  code: string | null;
  requestId: string | null;
}

interface LibraryState {
  books: UserBook[];
  loading: boolean;
  loaded: boolean;
  error: RecoverableError | null;
  retry: (() => Promise<void>) | null;
  filter: ReadingStatus | 'ALL';
  query: string;
  setFilter: (f: ReadingStatus | 'ALL') => void;
  setQuery: (q: string) => void;
  load: () => Promise<void>;
  reset: () => void;
  addBook: (payload: NewBookPayload) => Promise<UserBook>;
  updateBook: (id: string, patch: Partial<UserBook>) => Promise<void>;
  deleteBook: (id: string) => Promise<void>;
  uploadCover: (id: string, file: File) => Promise<void>;
}

function toRecoverableError(error: unknown): RecoverableError {
  if (error instanceof ApiError) {
    return { message: error.message, code: error.code, requestId: error.requestId };
  }

  return {
    message: error instanceof Error ? error.message : 'Ocurrió un error inesperado',
    code: null,
    requestId: null,
  };
}

const EMPTY_LIBRARY = {
  books: [],
  loading: false,
  loaded: false,
  error: null,
  retry: null,
  filter: 'ALL' as const,
  query: '',
};

// Identifica la carga vigente; las anteriores se descartan al responder.
let currentLoad = 0;

export const useLibraryStore = create<LibraryState>((set, get) => ({
  ...EMPTY_LIBRARY,
  setFilter: (filter) => set({ filter }),
  setQuery: (query) => set({ query }),

  load: async () => {
    const id = ++currentLoad;
    set({ loading: true, error: null, retry: null });
    try {
      const books = await api.fetchShelf();
      if (id !== currentLoad) return;
      set({ books, loading: false, loaded: true, error: null, retry: null });
    } catch (error) {
      if (id !== currentLoad) return;
      set({ error: toRecoverableError(error), loading: false, retry: () => get().load() });
    }
  },

  // Los libros son de una sola cuenta: no deben sobrevivir al cierre de sesión.
  reset: () => {
    currentLoad += 1;
    set(EMPTY_LIBRARY);
  },

  // Los fallos de estas acciones se propagan a quien las llama, que los muestra
  // junto al control usado. `error` queda reservado para la carga inicial.
  addBook: async (payload) => {
    const userBook = await api.addBook(payload);
    const others = get().books.filter((b) => b.id !== userBook.id);
    set({ books: [...others, userBook], error: null, retry: null });
    return userBook;
  },

  updateBook: async (id, patch) => {
    const updated = await api.updateShelfItem(id, patch);
    set({ books: get().books.map((b) => (b.id === id ? updated : b)), error: null, retry: null });
  },

  deleteBook: async (id) => {
    await api.deleteShelfItem(id);
    set({ books: get().books.filter((b) => b.id !== id), error: null, retry: null });
  },

  uploadCover: async (id, file) => {
    const updated = await api.uploadCover(id, file);
    set({ books: get().books.map((b) => (b.id === id ? updated : b)), error: null, retry: null });
  },
}));
