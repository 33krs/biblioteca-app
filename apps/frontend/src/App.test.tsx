import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import * as api from './lib/api';
import * as authApi from './lib/auth';
import { useAuthStore } from './store/useAuthStore';
import { useLibraryStore } from './store/useLibraryStore';
import type { UserBook } from './types';

vi.mock('./lib/api');
vi.mock('./lib/auth');

const EMPTY = 'Todavía no hay libros en tu estantería.';
const dune: UserBook = {
  id: 'ub1',
  bookId: 'b1',
  book: { id: 'b1', title: 'Dune', author: 'Frank Herbert' },
  status: 'READING',
  rating: 0,
  review: '',
  notes: '',
  customCoverUrl: null,
};

const settle = () => act(async () => {});

beforeEach(() => {
  vi.resetAllMocks();
  useAuthStore.setState(useAuthStore.getInitialState(), true);
  useLibraryStore.setState(useLibraryStore.getInitialState(), true);
  vi.mocked(authApi.fetchMe).mockResolvedValue({ id: 'u1', email: 'ana@test.com', name: 'Ana' });
});

afterEach(cleanup);

describe('App - carga de la estantería', () => {
  it('no afirma que la estantería está vacía mientras carga', async () => {
    vi.mocked(api.fetchShelf).mockReturnValue(new Promise(() => {}));
    render(<App />);
    await settle();

    expect(screen.getByText('Mi biblioteca')).toBeTruthy();
    expect(screen.queryByText(EMPTY)).toBeNull();
  });

  it('tampoco lo afirma si la carga falla', async () => {
    vi.mocked(api.fetchShelf).mockRejectedValue(new Error('Sin conexión'));
    render(<App />);
    await settle();

    expect(screen.getByRole('alert').textContent).toContain('Sin conexión');
    expect(screen.queryByText(EMPTY)).toBeNull();
  });

  it('lo dice cuando la estantería cargó vacía', async () => {
    vi.mocked(api.fetchShelf).mockResolvedValue([]);
    render(<App />);
    await settle();

    expect(screen.getByText(EMPTY)).toBeTruthy();
  });

  it('solo permite añadir libros cuando la estantería ya cargó', async () => {
    let respond!: (books: UserBook[]) => void;
    vi.mocked(api.fetchShelf).mockReturnValue(new Promise((resolve) => (respond = resolve)));
    vi.mocked(api.addBook).mockResolvedValue({ ...dune, id: 'ub2' });
    render(<App />);
    await settle();
    const add = screen.getByRole('button', { name: 'Añadir libro' }) as HTMLButtonElement;
    expect(add.disabled).toBe(true);

    await act(async () => respond([dune]));
    expect(add.disabled).toBe(false);
    await act(() => useLibraryStore.getState().addBook({ title: 'Dune', author: 'Frank Herbert' }));

    expect(useLibraryStore.getState().books.map((b) => b.id)).toEqual(['ub1', 'ub2']);
  });

  it('al cerrar sesión borra los libros de la memoria', async () => {
    vi.mocked(api.fetchShelf).mockResolvedValue([dune]);
    render(<App />);
    await settle();
    expect(useLibraryStore.getState().books).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Salir' }));
    await settle();

    expect(useAuthStore.getState().user).toBeNull();
    expect(useLibraryStore.getState().books).toEqual([]);
  });
});

describe('App - foco al cerrar el detalle', () => {
  async function openDune() {
    vi.mocked(api.fetchShelf).mockResolvedValue([dune]);
    render(<App />);
    await settle();
    const button = screen.getByRole('button', { name: /^Dune/ });
    button.focus();
    fireEvent.click(button);
    await settle();
  }

  it('sigue al libro cuando cambia de sección', async () => {
    vi.mocked(api.updateShelfItem).mockResolvedValue({ ...dune, status: 'TO_READ' });
    await openDune();

    fireEvent.click(screen.getByLabelText('Por leer'));
    fireEvent.click(screen.getByText('Guardar'));
    await settle();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^Dune/ }));
  });

  it('va al título de la página cuando el libro se elimina', async () => {
    vi.mocked(api.deleteShelfItem).mockResolvedValue(undefined);
    await openDune();

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(screen.getByText('Eliminar libro'));
    await settle();

    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });
});

describe('App - búsqueda y filtros', () => {
  const gabo: UserBook = {
    ...dune,
    id: 'ub3',
    status: 'READ',
    book: { id: 'b3', title: 'Cien años de soledad', author: 'Gabriel García Márquez' },
  };

  async function start(books: UserBook[]) {
    vi.mocked(api.fetchShelf).mockResolvedValue(books);
    render(<App />);
    await settle();
  }

  const search = (value: string) =>
    fireEvent.change(screen.getByLabelText('Buscar en tu estantería'), { target: { value } });
  const bookButton = (title: RegExp) => screen.queryByRole('button', { name: title });

  it('encuentra un libro aunque se busque sin tildes', async () => {
    await start([dune, gabo]);

    search('garcia marquez');

    expect(bookButton(/^Cien años/)).toBeTruthy();
    expect(bookButton(/^Dune/)).toBeNull();
  });

  it('anuncia cuántos resultados hay', async () => {
    await start([dune, gabo]);

    search('dune');
    expect(screen.getByText('1 resultado')).toBeTruthy();
    search('zzzz');
    expect(screen.getByText('Sin resultados')).toBeTruthy();
  });

  it('si el libro está fuera del filtro, lo dice y permite buscar en todos', async () => {
    await start([dune, gabo]);
    fireEvent.click(screen.getByRole('button', { name: /^Leyendo/ }));

    search('soledad');

    expect(screen.getByText('Ningún libro de «Leyendo» coincide con «soledad».')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Buscar en todos (1)' }));
    expect(bookButton(/^Cien años/)).toBeTruthy();
  });

  it('al borrar la búsqueda deja el foco en el buscador', async () => {
    await start([dune]);
    search('zzzz');

    fireEvent.click(screen.getByRole('button', { name: 'Borrar búsqueda' }));

    expect(document.activeElement).toBe(screen.getByLabelText('Buscar en tu estantería'));
  });

  it('muestra el libro recién añadido aunque el filtro lo ocultara', async () => {
    await start([dune]);
    vi.mocked(api.addBook).mockResolvedValue({
      ...dune,
      id: 'ub9',
      status: 'TO_READ',
      book: { id: 'b9', title: 'Aura', author: 'Carlos Fuentes' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Leyendo/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Añadir libro' }));
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Aura' } });
    fireEvent.click(screen.getByText('Añadir a la estantería'));
    await settle();

    expect(document.activeElement).toBe(bookButton(/^Aura/));
    expect(screen.getByText('«Aura» está en tu estantería.')).toBeTruthy();
  });

  it('avisa que el libro ya estaba y no lo repite', async () => {
    await start([dune]);
    vi.mocked(api.addBook).mockResolvedValue(dune);

    fireEvent.click(screen.getByRole('button', { name: 'Añadir libro' }));
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Dune' } });
    fireEvent.click(screen.getByText('Añadir a la estantería'));
    await settle();

    expect(screen.getByText('«Dune» ya estaba en tu estantería.')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Dune/ })).toHaveLength(1);
    expect(document.activeElement).toBe(bookButton(/^Dune/));
  });

  it('con la estantería vacía ofrece un solo botón para añadir y ningún buscador', async () => {
    await start([]);

    expect(screen.getAllByRole('button', { name: /Añadir/ })).toHaveLength(1);
    expect(screen.queryByLabelText('Buscar en tu estantería')).toBeNull();
  });
});
