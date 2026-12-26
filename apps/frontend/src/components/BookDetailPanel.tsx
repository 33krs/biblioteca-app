import { useEffect, useId, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { ImageOff, Star, Upload, X } from 'lucide-react';
import type { ReadingStatus, UserBook } from '../types';
import { coverUrlOf, STATUSES, STATUS_LABEL } from '../lib/covers';
import { ApiError } from '../lib/api';
import Cover from './Cover';
import Dialog from './Dialog';
import ErrorNotice from './ErrorNotice';

interface Props {
  userBook: UserBook;
  onClose: () => void;
  onSave: (patch: Partial<UserBook>) => Promise<void>;
  onDelete: () => Promise<void>;
  onUploadCover: (file: File) => Promise<void>;
}

interface ActionError {
  message: string;
  requestId: string | null;
  // 'save' submits the form as it is when retrying, not as it was when it failed.
  retry: 'save' | (() => Promise<void>) | null;
}

const MAX_COVER_BYTES = 5 * 1024 * 1024;

// The server refused this file, so sending it again cannot work.
function isRejected(error: unknown): boolean {
  return error instanceof ApiError && error.status !== null && error.status < 500;
}

export default function BookDetailPanel({
  userBook,
  onClose,
  onSave,
  onDelete,
  onUploadCover,
}: Props) {
  const { book } = userBook;
  const [status, setStatus] = useState<ReadingStatus>(userBook.status);
  const [rating, setRating] = useState(userBook.rating);
  const [review, setReview] = useState(userBook.review ?? '');
  const [notes, setNotes] = useState(userBook.notes ?? '');
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<'delete' | 'discard' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [coverStatus, setCoverStatus] = useState('');
  const uploadRef = useRef<HTMLButtonElement>(null);
  const firstStarRef = useRef<HTMLInputElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  // Where focus goes once its current control is gone and buttons are enabled again.
  const refocus = useRef<RefObject<HTMLButtonElement> | null>(null);
  const id = useId();

  const dirty =
    status !== userBook.status ||
    rating !== userBook.rating ||
    review !== (userBook.review ?? '') ||
    notes !== (userBook.notes ?? '');

  async function runAction(
    action: () => Promise<void>,
    retry: ActionError['retry'] | 'upload' = action,
  ) {
    setBusy(true);
    setActionError(null);
    try {
      await action();
    } catch (error) {
      setActionError({
        message: error instanceof Error ? error.message : 'No se pudo completar la acción',
        requestId: error instanceof ApiError ? error.requestId : null,
        retry: retry === 'upload' ? (isRejected(error) ? null : action) : retry,
      });
    } finally {
      setBusy(false);
    }
  }

  // The confirmation buttons disappear when cancelled; keep focus in the footer.
  function cancelConfirmation() {
    setConfirming(null);
    refocus.current = saveRef;
  }

  useEffect(() => {
    if (!refocus.current || busy) return;
    refocus.current.current?.focus();
    refocus.current = null;
  });

  function requestClose() {
    if (busy) return;
    if (dirty) setConfirming('discard');
    else onClose();
  }

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_COVER_BYTES) {
      setActionError({
        message: 'La portada no puede superar los 5 MiB. Elige una imagen más liviana.',
        requestId: null,
        retry: null,
      });
      return;
    }
    setCoverStatus('');
    void runAction(async () => {
      await onUploadCover(file);
      setCoverStatus('Portada actualizada.');
    }, 'upload');
  }

  function removeCover() {
    setCoverStatus('');
    void runAction(async () => {
      await onSave({ customCoverUrl: null });
      setCoverStatus('Portada quitada.');
      refocus.current = uploadRef; // "Quitar portada" is gone now.
    });
  }

  function save() {
    setConfirming(null);
    if (!dirty) {
      onClose();
      return;
    }
    void runAction(async () => {
      await onSave({ status, rating, review, notes });
      onClose();
    }, 'save');
  }

  function retryAction() {
    if (actionError?.retry === 'save') save();
    else if (actionError?.retry) void runAction(actionError.retry);
  }

  function remove() {
    setConfirming(null);
    void runAction(onDelete);
  }

  return (
    <Dialog
      labelledBy={`${id}-title`}
      onRequestClose={requestClose}
      // The padding keeps a focused field from hiding behind the sticky footer.
      className="ml-auto h-dvh w-full scroll-pb-32 sm:w-[min(56rem,92vw)]"
    >
      <form
        className="flex min-h-full flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="grid flex-1 grid-cols-1 content-start gap-x-10 gap-y-6 p-5 sm:p-8 md:grid-cols-[15rem_1fr]">
          <div className="flex items-start justify-between gap-4 md:col-span-2">
            <div className="min-w-0">
              <h2
                id={`${id}-title`}
                tabIndex={-1}
                data-autofocus
                className="break-words text-[min(1.5rem,9vw)] font-extrabold leading-tight focus:outline-none sm:text-3xl"
              >
                {book.title}
              </h2>
              <p className="mt-1 break-words text-lg text-soft">{book.author}</p>
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Cerrar"
              className="btn btn-secondary w-11 shrink-0 px-0"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-end gap-5 md:block">
            <div className="w-32 shrink-0 md:w-full">
              <Cover
                title={book.title}
                author={book.author}
                imageUrl={coverUrlOf(userBook)}
                style={{ viewTransitionName: 'book' }}
              />
            </div>
            <div className="md:mt-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFile}
                aria-label="Archivo de portada"
                className="hidden"
              />
              <button
                ref={uploadRef}
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="btn-text"
              >
                <Upload size={18} aria-hidden="true" /> Subir portada
              </button>
              {userBook.customCoverUrl && (
                <button type="button" disabled={busy} onClick={removeCover} className="btn-text">
                  <ImageOff size={18} aria-hidden="true" /> Quitar portada
                </button>
              )}
              <p className="text-sm text-soft">JPEG, PNG o WebP, hasta 5 MiB.</p>
              <p role="status" className="text-sm font-semibold">
                {coverStatus}
              </p>
            </div>
          </div>

          <div className="min-w-0 space-y-6">
            <fieldset>
              <legend className="label">Estado de lectura</legend>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(5.5rem,100%),1fr))] gap-px overflow-hidden rounded-md border border-edge bg-edge">
                {STATUSES.map((key) => (
                  <label
                    key={key}
                    className="flex min-h-11 cursor-pointer items-center justify-center bg-white px-2 text-center font-semibold transition-colors duration-150 hover:bg-wall has-[:checked]:bg-cobalt has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:-outline-offset-4 has-[:focus-visible]:outline-mustard"
                  >
                    <input
                      type="radio"
                      name={`${id}-status`}
                      checked={status === key}
                      onChange={() => setStatus(key)}
                      className="sr-only"
                    />
                    {STATUS_LABEL[key]}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="label">Mi valoración</legend>
              <div className="flex flex-wrap items-center gap-x-3">
                <div className="-ml-2 flex flex-wrap">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label
                      key={n}
                      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-cobalt"
                    >
                      <input
                        ref={n === 1 ? firstStarRef : undefined}
                        type="radio"
                        name={`${id}-rating`}
                        checked={rating === n}
                        onChange={() => setRating(n)}
                        aria-label={n === 1 ? '1 estrella' : `${n} estrellas`}
                        className="sr-only"
                      />
                      <Star
                        size={28}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className={`transition-colors duration-150 ${
                          n <= (rating ?? 0) ? 'fill-mustard' : 'fill-transparent'
                        }`}
                      />
                    </label>
                  ))}
                </div>
                {rating !== null ? (
                  <>
                    <span className="font-semibold">{rating} de 5</span>
                    <button
                      type="button"
                      onClick={() => {
                        setRating(null);
                        firstStarRef.current?.focus();
                      }}
                      className="btn-text"
                    >
                      Quitar valoración
                    </button>
                  </>
                ) : (
                  <span className="text-soft">Sin valorar</span>
                )}
              </div>
            </fieldset>

            <div>
              <label htmlFor={`${id}-review`} className="label">
                Reseña
              </label>
              <textarea
                id={`${id}-review`}
                value={review}
                onChange={(e) => setReview(e.target.value)}
                maxLength={10000}
                rows={6}
                placeholder="¿Qué te pareció el libro?"
                className="field"
              />
            </div>

            <div>
              <label htmlFor={`${id}-notes`} className="label">
                Notas y referencias
              </label>
              <textarea
                id={`${id}-notes`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={10000}
                rows={4}
                placeholder="Citas, referencias, próximas relecturas..."
                className="field"
              />
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 max-h-[50dvh] overflow-y-auto border-t border-edge bg-surface px-5 py-4 sm:px-8">
          {actionError && (
            <ErrorNotice
              className="mb-4"
              message={actionError.message}
              requestId={actionError.requestId}
              onRetry={actionError.retry && retryAction}
            />
          )}

          {confirming === 'delete' && (
            <div role="group" aria-label="Confirmar eliminación">
              <p className="mb-3 max-w-prose">
                ¿Eliminar «{book.title}» de tu estantería? También se borran tu reseña y tus notas.
              </p>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={remove} className="btn btn-danger">
                  Eliminar libro
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={cancelConfirmation}
                  className="btn btn-secondary"
                >
                  Conservar
                </button>
              </div>
            </div>
          )}

          {confirming === 'discard' && (
            <div role="group" aria-label="Cambios sin guardar">
              <p className="mb-3">Tienes cambios sin guardar.</p>
              <div className="flex flex-wrap gap-3">
                <button type="submit" autoFocus className="btn btn-primary">
                  Guardar cambios
                </button>
                <button type="button" onClick={onClose} className="btn btn-secondary">
                  Descartar cambios
                </button>
                <button type="button" onClick={cancelConfirmation} className="btn-text">
                  Seguir editando
                </button>
              </div>
            </div>
          )}

          {confirming === null && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                ref={saveRef}
                type="submit"
                disabled={busy}
                className="btn btn-primary min-w-36"
              >
                {busy ? 'Un momento...' : 'Guardar'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming('delete')}
                className="btn-text text-danger"
              >
                Eliminar
              </button>
            </div>
          )}
        </div>
      </form>
    </Dialog>
  );
}
