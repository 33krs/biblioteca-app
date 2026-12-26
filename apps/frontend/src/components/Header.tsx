import { LogOut, Plus, Search } from 'lucide-react';

interface HeaderProps {
  loaded: boolean;
  total: number;
  readCount: number;
  query: string;
  onQueryChange: (q: string) => void;
  onAdd: () => void;
  onLogout: () => void;
}

function summary(total: number, readCount: number): string {
  if (total === 0) return 'Todavía no hay libros en tu estantería.';
  const books = total === 1 ? '1 libro' : `${total} libros`;
  if (readCount === 0) return `${books} en la estantería, ninguno leído todavía.`;
  return `${books} en la estantería, ${readCount} ${readCount === 1 ? 'leído' : 'leídos'}.`;
}

export default function Header({
  loaded,
  total,
  readCount,
  query,
  onQueryChange,
  onAdd,
  onLogout,
}: HeaderProps) {
  // An empty shelf has its own add button, and nothing to search.
  const empty = loaded && total === 0;

  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div>
        <h1
          tabIndex={-1}
          className="heading text-[min(2.25rem,11vw)] leading-tight focus:outline-none sm:text-5xl"
        >
          Mi biblioteca
        </h1>
        <p className="mt-2 min-h-6 text-soft">{loaded && summary(total, readCount)}</p>
      </div>
      <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
        {!empty && (
          <>
            <div className="relative w-full sm:w-64">
              <Search
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-soft"
              />
              <input
                id="shelf-search"
                type="search"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                aria-label="Buscar en tu estantería"
                placeholder="Buscar título o autor"
                className="field pl-10"
              />
            </div>
            <button
              type="button"
              onClick={onAdd}
              disabled={!loaded}
              className="btn btn-primary flex-1 sm:flex-none"
            >
              <Plus size={20} aria-hidden="true" /> Añadir libro
            </button>
          </>
        )}
        <button type="button" onClick={onLogout} className="btn btn-secondary ml-auto">
          <LogOut size={20} aria-hidden="true" /> Salir
        </button>
      </div>
    </header>
  );
}
