import type { CSSProperties, ReactNode } from 'react';
import { Plus } from 'lucide-react';
import type { ReadingStatus, UserBook } from '../types';
import { coverDesign, coverUrlOf, fitSpineTitle, STATUS_LABEL } from '../lib/covers';
import { useMediaQuery } from '../lib/useMediaQuery';
import Cover from './Cover';

type SelectBook = (id: string, element: HTMLElement) => void;

interface Props {
  /** Books that match the current filter and search. */
  books: UserBook[];
  /** Every book on the shelf, matching or not. */
  total: number;
  filter: ReadingStatus | 'ALL';
  query: string;
  onSelect: SelectBook;
  onAdd: () => void;
  onClearSearch: () => void;
  /** Books that match the search but are hidden by the filter. */
  matchesElsewhere?: number;
  onShowAll?: () => void;
}

function bookLabel({ book, status, rating }: UserBook): string {
  const rated = rating ? `, ${rating} de 5 estrellas` : '';
  return `${book.title}, de ${book.author}. ${STATUS_LABEL[status]}${rated}`;
}

const GRID = 'grid gap-y-10 grid-cols-[repeat(auto-fill,minmax(min(6.75rem,100%),1fr))]';
const COVER_ROWS = {
  regular: `${GRID} sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]`,
  large: `${GRID} grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] sm:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))]`,
};

interface RowProps {
  books: UserBook[];
  onSelect: SelectBook;
}

function CoverRow({
  books,
  onSelect,
  size = 'regular',
  showStatus = false,
}: RowProps & { size?: keyof typeof COVER_ROWS; showStatus?: boolean }) {
  return (
    <ul className={`shelf pt-2 ${COVER_ROWS[size]}`}>
      {/* Aligned to the bottom so that sub-pixel cover heights do not step the board. */}
      {books.map((userBook) => (
        <li key={userBook.id} className="flex flex-col justify-end">
          <div className="px-1.5 sm:px-2.5">
            <button
              type="button"
              className="book"
              data-book={userBook.id}
              aria-label={bookLabel(userBook)}
              onClick={(event) => onSelect(userBook.id, event.currentTarget)}
            >
              <Cover
                title={userBook.book.title}
                author={userBook.book.author}
                imageUrl={coverUrlOf(userBook)}
              />
            </button>
          </div>
          <div className="board" />
          {showStatus && (
            <p className="px-1.5 pt-2 text-sm text-soft sm:px-2.5">
              {STATUS_LABEL[userBook.status]}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function SpineRow({ books, onSelect }: RowProps) {
  return (
    <ul className="shelf flex flex-wrap gap-y-10 pt-2">
      {books.map((userBook) => {
        const { title, author } = userBook.book;
        const { ink, spineWidth, spineHeight } = coverDesign(title, author);
        const spineTitle = fitSpineTitle(title);
        const style: CSSProperties = {
          width: spineWidth,
          height: `${spineHeight}%`,
          backgroundColor: ink.paper,
          color: ink.text,
        };
        return (
          <li key={userBook.id}>
            <div className="flex h-64 items-end px-px">
              <button
                type="button"
                className="book spine"
                style={style}
                title={`${title}, de ${author}`}
                data-book={userBook.id}
                aria-label={bookLabel(userBook)}
                onClick={(event) => onSelect(userBook.id, event.currentTarget)}
              >
                <span className="spine-text" style={{ fontSize: spineTitle.size }}>
                  {spineTitle.text}
                </span>
                <span className="block h-2 w-full" style={{ backgroundColor: ink.figure }} />
              </button>
            </div>
            <div className="board" />
          </li>
        );
      })}
    </ul>
  );
}

function Section({
  id,
  title,
  count,
  children,
}: {
  id: string;
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mb-14">
      <h2 id={id} className="mb-3 flex items-baseline gap-2 text-xl font-bold">
        {title} <span className="text-base font-normal text-soft">{count}</span>
      </h2>
      {children}
    </section>
  );
}

function EmptyShelf({ children }: { children: ReactNode }) {
  return (
    <div>
      <div className="flex min-h-32 flex-col items-start justify-end gap-3 pb-5">{children}</div>
      <div className="board" />
    </div>
  );
}

export default function ShelfView({
  books,
  total,
  filter,
  query,
  onSelect,
  onAdd,
  onClearSearch,
  matchesElsewhere = 0,
  onShowAll,
}: Props) {
  // Spines need room and a precise pointer; phones get covers instead.
  const showSpines = useMediaQuery('(min-width: 640px)');
  const search = query.trim();

  if (total === 0) {
    return (
      <EmptyShelf>
        <p className="max-w-prose text-balance text-lg">
          Busca un libro por título o autor, o escríbelo a mano. Si no tiene portada, le hacemos
          una.
        </p>
        <button type="button" onClick={onAdd} className="btn btn-primary">
          <Plus size={20} aria-hidden="true" /> <span>Añadir tu primer libro</span>
        </button>
      </EmptyShelf>
    );
  }

  if (books.length === 0) {
    return (
      <EmptyShelf>
        {search ? (
          <>
            <p className="max-w-full break-words text-lg">
              {filter === 'ALL'
                ? `Ningún libro coincide con «${search}».`
                : `Ningún libro de «${STATUS_LABEL[filter]}» coincide con «${search}».`}
            </p>
            <div className="flex flex-wrap gap-3">
              {matchesElsewhere > 0 && (
                <button type="button" onClick={onShowAll} className="btn btn-primary">
                  Buscar en todos ({matchesElsewhere})
                </button>
              )}
              <button type="button" onClick={onClearSearch} className="btn btn-secondary">
                Borrar búsqueda
              </button>
            </div>
          </>
        ) : (
          <p className="text-lg">
            {filter === 'ALL'
              ? 'No hay libros para mostrar.'
              : `No tienes libros en «${STATUS_LABEL[filter]}». Abre un libro para cambiar su estado.`}
          </p>
        )}
      </EmptyShelf>
    );
  }

  if (search || filter !== 'ALL') {
    return <CoverRow books={books} onSelect={onSelect} showStatus={filter === 'ALL'} />;
  }

  const byStatus = (status: ReadingStatus) => books.filter((book) => book.status === status);
  const reading = byStatus('READING');
  const toRead = byStatus('TO_READ');
  const read = byStatus('READ');

  return (
    <>
      <Section id="shelf-reading" title={STATUS_LABEL.READING} count={reading.length}>
        {reading.length > 0 ? (
          <CoverRow books={reading} onSelect={onSelect} size="large" />
        ) : (
          <EmptyShelf>
            <p className="text-soft">
              No estás leyendo ningún libro. Abre uno y márcalo como «Leyendo».
            </p>
          </EmptyShelf>
        )}
      </Section>
      {toRead.length > 0 && (
        <Section id="shelf-to-read" title={STATUS_LABEL.TO_READ} count={toRead.length}>
          <CoverRow books={toRead} onSelect={onSelect} />
        </Section>
      )}
      {read.length > 0 && (
        <Section id="shelf-read" title={STATUS_LABEL.READ} count={read.length}>
          {showSpines ? (
            <SpineRow books={read} onSelect={onSelect} />
          ) : (
            <CoverRow books={read} onSelect={onSelect} />
          )}
        </Section>
      )}
    </>
  );
}

export function ShelfSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Cargando estantería...</span>
      <div aria-hidden="true" className={`shelf ${COVER_ROWS.regular}`}>
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index}>
            <div className="px-1.5 sm:px-2.5">
              <div className="aspect-[2/3] animate-pulse rounded-sm bg-ink/10" />
            </div>
            <div className="board" />
          </div>
        ))}
      </div>
    </div>
  );
}
