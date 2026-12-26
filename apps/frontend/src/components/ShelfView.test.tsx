import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import ShelfView from './ShelfView';
import type { ReadingStatus, UserBook } from '../types';

function makeBook(id: string, title: string, status: ReadingStatus): UserBook {
  return {
    id,
    bookId: id,
    book: { id, title, author: 'Autora' },
    status,
    rating: null,
    review: null,
    notes: null,
    customCoverUrl: null,
  };
}

const books = [
  makeBook('1', 'Ficciones', 'READING'),
  makeBook('2', 'Dune', 'TO_READ'),
  makeBook('3', 'Rayuela', 'READ'),
];

const props = {
  books,
  total: books.length,
  filter: 'ALL' as const,
  query: '',
  onSelect: vi.fn(),
  onAdd: vi.fn(),
  onClearSearch: vi.fn(),
};

afterEach(() => vi.clearAllMocks());

describe('ShelfView', () => {
  it('separa los libros por estado de lectura', () => {
    render(<ShelfView {...props} />);

    const reading = screen.getByRole('region', { name: /Leyendo/ });
    const read = screen.getByRole('region', { name: /Leído/ });

    expect(within(reading).getByRole('button', { name: /Ficciones/ })).toBeTruthy();
    expect(within(reading).queryByRole('button', { name: /Rayuela/ })).toBeNull();
    expect(within(read).getByRole('button', { name: /Rayuela/ })).toBeTruthy();
  });

  it('abre el libro elegido', () => {
    render(<ShelfView {...props} />);

    fireEvent.click(screen.getByRole('button', { name: /Dune/ }));

    expect(props.onSelect.mock.calls[0][0]).toBe('2');
  });

  it('al buscar muestra una sola lista con el estado de cada libro', () => {
    render(<ShelfView {...props} query="u" books={[books[1], books[2]]} />);

    expect(screen.queryByRole('region', { name: /Leyendo/ })).toBeNull();
    expect(screen.getByText('Por leer')).toBeTruthy();
    expect(screen.getByText('Leído')).toBeTruthy();
  });

  it('una búsqueda sin resultados se puede borrar', () => {
    render(<ShelfView {...props} query="xyz" books={[]} />);

    expect(screen.getByText(/Ningún libro coincide con «xyz»/)).toBeTruthy();
    fireEvent.click(screen.getByText('Borrar búsqueda'));
    expect(props.onClearSearch).toHaveBeenCalled();
  });

  it('una estantería vacía invita a añadir el primer libro', () => {
    render(<ShelfView {...props} books={[]} total={0} />);

    fireEvent.click(screen.getByText('Añadir tu primer libro'));
    expect(props.onAdd).toHaveBeenCalled();
  });
});
