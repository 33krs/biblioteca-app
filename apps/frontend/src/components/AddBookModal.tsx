import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { ApiError, searchBooks } from '../lib/api';
import type { GoogleBookResult, NewBookPayload } from '../types';
import Cover from './Cover';
import Dialog from './Dialog';
import ErrorNotice from './ErrorNotice';

interface Props {
  onClose: () => void;
  onAdd: (payload: NewBookPayload) => Promise<void>;
}

export default function AddBookModal({ onClose, onAdd }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GoogleBookResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selected, setSelected] = useState<GoogleBookResult | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<{ message: string; requestId: string | null } | null>(
    null,
  );
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const id = useId();

  // Typed text is not lost without asking.
  function requestClose() {
    if (saving) return;
    if (title.trim() || author.trim()) setConfirmingDiscard(true);
    else onClose();
  }

  useEffect(() => {
    if (query.trim().length < 3 || selected) {
      setResults([]);
      setSearchError(null);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const found = await searchBooks(query.trim(), controller.signal);
        if (controller.signal.aborted) return;
        setResults(found);
        if (found.length === 0) {
          setSearchError('Google Books no encontró ese libro. Puedes escribirlo a mano.');
        }
      } catch (e) {
        if (controller.signal.aborted) return;
        setResults([]);
        setSearchError(e instanceof Error ? e.message : 'No se pudo buscar en Google Books.');
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 400);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, selected]);

  function pickResult(r: GoogleBookResult) {
    setSelected(r);
    setTitle(r.title);
    setAuthor(r.author);
    setResults([]);
  }

  function clearSelection() {
    setSelected(null);
    setTitle('');
    setAuthor('');
    setQuery('');
  }

  async function save() {
    if (!title.trim() || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onAdd({
        title: title.trim(),
        author: author.trim() || 'Autor desconocido',
        coverUrl: selected?.coverUrl,
        isbn: selected?.isbn,
        publishedYear: selected?.publishedYear,
        description: selected?.description,
        externalId: selected?.externalId,
      });
    } catch (error) {
      setSaveError({
        message: error instanceof Error ? error.message : 'No se pudo añadir el libro',
        requestId: error instanceof ApiError ? error.requestId : null,
      });
      setSaving(false);
      return;
    }
    onClose();
  }

  return (
    <Dialog
      labelledBy={`${id}-title`}
      onRequestClose={requestClose}
      className="h-dvh w-full sm:m-auto sm:h-fit sm:max-h-[90dvh] sm:w-[min(48rem,92vw)] sm:rounded-lg"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="p-5 sm:p-8"
      >
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2
            id={`${id}-title`}
            className="min-w-0 text-[min(1.5rem,9vw)] font-extrabold leading-tight sm:text-3xl"
          >
            Añadir libro
          </h2>
          <button
            type="button"
            onClick={requestClose}
            disabled={saving}
            aria-label="Cerrar"
            className="btn btn-secondary w-11 shrink-0 px-0"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 items-start gap-x-8 gap-y-6 sm:grid-cols-[1fr_13rem]">
          <div className="min-w-0 space-y-5">
            {!selected && (
              <div>
                <label htmlFor={`${id}-search`} className="label">
                  Buscar en Google Books
                </label>
                <div className="relative">
                  <Search
                    size={18}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-soft"
                  />
                  <input
                    id={`${id}-search`}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Título o autor..."
                    data-autofocus
                    autoComplete="off"
                    className="field px-10"
                  />
                  {searching && (
                    <Loader2
                      size={18}
                      aria-hidden="true"
                      className="absolute right-3 top-[calc(50%-9px)] animate-spin text-soft"
                    />
                  )}
                </div>
                <div aria-live="polite">
                  {searching && <span className="sr-only">Buscando...</span>}
                  {searchError && !searching && <p className="mt-2 text-soft">{searchError}</p>}
                </div>
                {results.length > 0 && (
                  <ul
                    aria-label="Resultados de Google Books"
                    className="mt-2 max-h-72 divide-y divide-wall overflow-y-auto rounded-md border border-edge bg-white"
                  >
                    {results.map((r) => (
                      <li key={r.externalId}>
                        <button
                          type="button"
                          onClick={() => pickResult(r)}
                          className="flex min-h-11 w-full items-center gap-3 p-2.5 text-left transition-colors duration-150 hover:bg-wall focus-visible:-outline-offset-2"
                        >
                          <span className="h-14 w-10 shrink-0 overflow-hidden rounded-sm bg-wall">
                            {r.coverUrl && (
                              <img
                                src={r.coverUrl}
                                alt=""
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span className="line-clamp-2 font-semibold">{r.title}</span>
                            <span className="block truncate text-sm text-soft">
                              {r.publishedYear ? `${r.author}, ${r.publishedYear}` : r.author}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {selected && (
              <button type="button" onClick={clearSelection} className="btn-text -mt-3">
                Buscar otro libro
              </button>
            )}

            <div>
              <label htmlFor={`${id}-book-title`} className="label">
                Título
              </label>
              <input
                ref={titleRef}
                id={`${id}-book-title`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={500}
                autoComplete="off"
                className="field"
              />
            </div>
            <div>
              <label htmlFor={`${id}-author`} className="label">
                Autor
              </label>
              <input
                id={`${id}-author`}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                maxLength={500}
                autoComplete="off"
                className="field"
              />
            </div>
          </div>

          {/* The cover is drawn while the reader types. */}
          <div aria-hidden="true" className="mx-auto w-36 max-w-full sm:w-full">
            {title.trim() ? (
              <Cover
                title={title}
                author={author.trim() || 'Autor desconocido'}
                imageUrl={selected?.coverUrl}
              />
            ) : (
              <div className="hidden aspect-[2/3] items-end sm:flex rounded-sm border-2 border-dashed border-edge p-4 text-soft">
                Así se verá la portada
              </div>
            )}
          </div>
        </div>

        {saveError && (
          <ErrorNotice
            className="mt-6"
            message={saveError.message}
            requestId={saveError.requestId}
            onRetry={() => void save()}
          />
        )}

        {confirmingDiscard ? (
          <div role="group" aria-label="Cambios sin guardar" className="mt-6">
            <p className="mb-3">Todavía no añadiste este libro.</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setConfirmingDiscard(false);
                  titleRef.current?.focus();
                }}
                className="btn btn-primary"
              >
                Seguir editando
              </button>
              <button type="button" onClick={onClose} className="btn btn-secondary">
                Descartar
              </button>
            </div>
          </div>
        ) : (
          <button type="submit" disabled={saving} className="btn btn-primary mt-6 w-full sm:w-auto">
            {saving ? 'Un momento...' : 'Añadir a la estantería'}
          </button>
        )}
      </form>
    </Dialog>
  );
}
