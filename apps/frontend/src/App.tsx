import { useEffect, useRef, useState } from 'react';
import { useLibraryStore } from './store/useLibraryStore';
import { useAuthStore } from './store/useAuthStore';
import ErrorNotice from './components/ErrorNotice';
import Header from './components/Header';
import FilterTabs from './components/FilterTabs';
import ShelfView, { ShelfSkeleton } from './components/ShelfView';
import BookDetailPanel from './components/BookDetailPanel';
import AddBookModal from './components/AddBookModal';
import AuthScreen from './components/AuthScreen';
import ResetPasswordScreen from './components/ResetPasswordScreen';
import { withViewTransition } from './lib/viewTransition';
import { matchesQuery } from './lib/search';
import type { ReadingStatus } from './types';

function getResetToken(): string | null {
  return new URLSearchParams(window.location.search).get('resetToken');
}

export default function App() {
  const { user, ready, hydrate, logout } = useAuthStore();
  const [resetToken, setResetToken] = useState<string | null>(getResetToken);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (resetToken) {
    return (
      <ResetPasswordScreen
        token={resetToken}
        onDone={() => {
          window.history.replaceState(null, '', window.location.pathname);
          setResetToken(null);
        }}
      />
    );
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <ShelfSkeleton />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return <Library onLogout={logout} />;
}

const NOTICE_MS = 4000;

function Library({ onLogout }: { onLogout: () => Promise<void> }) {
  const {
    books,
    filter,
    query,
    setFilter,
    setQuery,
    load,
    reset,
    addBook,
    updateBook,
    deleteBook,
    uploadCover,
    loaded,
    error,
    retry,
  } = useLibraryStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const lastOpened = useRef<string | null>(null);
  const lastAdded = useRef<string | null>(null);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => {
    void load();
    return reset;
  }, [load, reset]);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(''), NOTICE_MS);
    return () => clearTimeout(timeout);
  }, [notice]);

  const search = query.trim();
  const matching = books.filter((b) => matchesQuery(b, search));
  const filtered = matching.filter((b) => filter === 'ALL' || b.status === filter);

  const countOf = (status: ReadingStatus) => books.filter((b) => b.status === status).length;
  const counts = {
    ALL: books.length,
    TO_READ: countOf('TO_READ'),
    READING: countOf('READING'),
    READ: countOf('READ'),
  };
  const selected = books.find((b) => b.id === selectedId) || null;

  // The dialog returns focus to the book that opened it. If that button is gone,
  // follow the book to its new place, or go to the page title if it was deleted.
  useEffect(() => {
    if (selected) {
      lastOpened.current = selected.id;
      return;
    }
    const id = lastOpened.current;
    lastOpened.current = null;
    if (!id || (document.activeElement && document.activeElement !== document.body)) return;
    const target =
      document.querySelector<HTMLElement>(`[data-book="${CSS.escape(id)}"]`) ??
      document.querySelector<HTMLElement>('h1');
    target?.focus();
  }, [selected]);

  // Runs after the add dialog has handed focus back, so the new book wins.
  useEffect(() => {
    if (addOpen || !lastAdded.current) return;
    const id = CSS.escape(lastAdded.current);
    lastAdded.current = null;
    document.querySelector<HTMLElement>(`[data-book="${id}"]`)?.focus();
  }, [addOpen]);

  // The chosen book travels from the shelf into the panel.
  function openBook(id: string, element: HTMLElement) {
    element.style.viewTransitionName = 'book';
    withViewTransition(() => {
      element.style.viewTransitionName = '';
      setSelectedId(id);
    });
  }

  async function handleLogout() {
    setLogoutError(null);
    try {
      await onLogout();
    } catch (e) {
      setLogoutError(e instanceof Error ? e.message : 'No se pudo cerrar la sesión');
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
      <Header
        loaded={loaded}
        total={counts.ALL}
        readCount={counts.READ}
        query={query}
        onQueryChange={setQuery}
        onAdd={() => setAddOpen(true)}
        onLogout={() => void handleLogout()}
      />

      <main>
        <p role="status" className="sr-only">
          {search &&
            loaded &&
            (filtered.length === 0
              ? 'Sin resultados'
              : filtered.length === 1
              ? '1 resultado'
              : `${filtered.length} resultados`)}
        </p>

        {logoutError && (
          <ErrorNotice className="mb-8" message={logoutError} onRetry={() => void handleLogout()} />
        )}

        {books.length > 0 && !error && (
          <FilterTabs value={filter} onChange={setFilter} counts={counts} />
        )}

        {!loaded && !error && <ShelfSkeleton />}

        {error && (
          <ErrorNotice
            message={error.message}
            requestId={error.requestId}
            onRetry={retry && (() => void retry())}
          />
        )}

        {loaded && !error && (
          <ShelfView
            books={filtered}
            total={books.length}
            filter={filter}
            query={query}
            onSelect={openBook}
            onAdd={() => setAddOpen(true)}
            onClearSearch={() => {
              setQuery('');
              document.getElementById('shelf-search')?.focus();
            }}
            matchesElsewhere={matching.length - filtered.length}
            onShowAll={() => {
              setFilter('ALL');
              document.getElementById('shelf-search')?.focus();
            }}
          />
        )}
      </main>

      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-10 flex justify-center px-5"
      >
        {notice && (
          <p className="max-w-full break-words rounded-md bg-ink px-4 py-3 font-medium text-white shadow-lg">
            {notice}
          </p>
        )}
      </div>

      {addOpen && (
        <AddBookModal
          onClose={() => setAddOpen(false)}
          onAdd={async (payload) => {
            const added = await addBook(payload);
            // The server returns the existing entry when the book is already shelved.
            const alreadyShelved = books.some((book) => book.id === added.id);
            const shown =
              (filter === 'ALL' || filter === added.status) && matchesQuery(added, search);
            if (!shown) {
              setFilter('ALL');
              setQuery('');
            }
            lastAdded.current = added.id;
            setNotice(
              `«${payload.title}» ${alreadyShelved ? 'ya estaba' : 'está'} en tu estantería.`,
            );
          }}
        />
      )}

      {selected && (
        <BookDetailPanel
          key={selected.id}
          userBook={selected}
          onClose={() => setSelectedId(null)}
          onSave={async (patch) => {
            await updateBook(selected.id, patch);
            setNotice(patch.customCoverUrl === null ? 'Portada quitada.' : 'Cambios guardados.');
          }}
          onDelete={async () => {
            await deleteBook(selected.id);
            setNotice(`«${selected.book.title}» ya no está en tu estantería.`);
          }}
          onUploadCover={async (file) => {
            await uploadCover(selected.id, file);
            setNotice('Portada actualizada.');
          }}
        />
      )}
    </div>
  );
}
