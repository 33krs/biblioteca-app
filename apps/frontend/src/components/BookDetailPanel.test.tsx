import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import BookDetailPanel from './BookDetailPanel';
import { ApiError } from '../lib/api';
import type { UserBook } from '../types';

const book: UserBook = {
  id: 'ub1',
  bookId: 'b1',
  book: { id: 'b1', title: 'Rayuela', author: 'Julio Cortázar' },
  status: 'TO_READ',
  rating: null,
  review: null,
  notes: null,
  customCoverUrl: null,
};

const actions = {
  onClose: vi.fn(),
  onSave: vi.fn(),
  onDelete: vi.fn(),
  onUploadCover: vi.fn(),
};

beforeEach(() => {
  vi.resetAllMocks();
  actions.onSave.mockResolvedValue(undefined);
  actions.onDelete.mockResolvedValue(undefined);
  actions.onUploadCover.mockResolvedValue(undefined);
});

function renderPanel(overrides: Partial<UserBook> = {}) {
  render(<BookDetailPanel userBook={{ ...book, ...overrides }} {...actions} />);
}

describe('valoración', () => {
  it('guarda un libro sin valorar con rating null, no 0', async () => {
    renderPanel();

    fireEvent.click(screen.getByLabelText('Leído'));
    fireEvent.click(screen.getByText('Guardar'));

    await waitFor(() => expect(actions.onClose).toHaveBeenCalled());
    expect(actions.onSave).toHaveBeenCalledWith({
      status: 'READ',
      rating: null,
      review: '',
      notes: '',
    });
  });

  it('permite valorar y quitar la valoración', async () => {
    renderPanel({ rating: 4 });

    expect((screen.getByLabelText('4 estrellas') as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByText('Quitar valoración'));
    fireEvent.click(screen.getByText('Guardar'));

    await waitFor(() => expect(actions.onSave).toHaveBeenCalled());
    expect(actions.onSave.mock.calls[0][0].rating).toBeNull();
  });
});

describe('cierre', () => {
  it('se cierra con Escape si no hay cambios', () => {
    renderPanel();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(actions.onClose).toHaveBeenCalled();
  });

  it('pregunta antes de descartar cambios sin guardar', () => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('Reseña'), { target: { value: 'Una maravilla' } });

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(actions.onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Descartar cambios'));
    expect(actions.onClose).toHaveBeenCalled();
  });
});

describe('eliminar', () => {
  it('pide confirmación antes de eliminar', async () => {
    renderPanel();

    fireEvent.click(screen.getByText('Eliminar'));
    expect(actions.onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Eliminar libro'));
    await waitFor(() => expect(actions.onDelete).toHaveBeenCalledTimes(1));
  });

  it('no elimina si el usuario decide conservarlo', () => {
    renderPanel();

    fireEvent.click(screen.getByText('Eliminar'));
    fireEvent.click(screen.getByText('Conservar'));

    expect(actions.onDelete).not.toHaveBeenCalled();
    expect(screen.getByText('Guardar')).toBeTruthy();
  });
});

describe('errores', () => {
  it('muestra el fallo, conserva lo escrito y permite reintentar', async () => {
    actions.onSave.mockRejectedValueOnce(new Error('No se pudo actualizar el libro'));
    renderPanel();
    fireEvent.change(screen.getByLabelText('Reseña'), { target: { value: 'Una maravilla' } });

    fireEvent.click(screen.getByText('Guardar'));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'No se pudo actualizar el libro',
    );
    expect((screen.getByLabelText('Reseña') as HTMLTextAreaElement).value).toBe('Una maravilla');
    expect(actions.onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Reintentar'));
    await waitFor(() => expect(actions.onClose).toHaveBeenCalled());
  });
});

describe('portada', () => {
  it('permite quitar la portada personalizada', async () => {
    renderPanel({ customCoverUrl: '/uploads/a.png' });

    fireEvent.click(screen.getByText('Quitar portada'));

    await waitFor(() => expect(actions.onSave).toHaveBeenCalledWith({ customCoverUrl: null }));
    expect(actions.onClose).not.toHaveBeenCalled();
  });
});

describe('reintentar', () => {
  it('guarda lo que hay escrito ahora, no lo del primer intento', async () => {
    actions.onSave.mockRejectedValueOnce(new Error('Sin conexión'));
    renderPanel();
    fireEvent.change(screen.getByLabelText('Reseña'), { target: { value: 'Primera' } });
    fireEvent.click(screen.getByText('Guardar'));
    await screen.findByRole('alert');

    fireEvent.change(screen.getByLabelText('Reseña'), { target: { value: 'Segunda' } });
    fireEvent.click(screen.getByText('Reintentar'));

    await waitFor(() => expect(actions.onClose).toHaveBeenCalled());
    expect(actions.onSave.mock.calls[1][0].review).toBe('Segunda');
  });

  it('no se ofrece para una portada demasiado pesada', async () => {
    renderPanel();
    const file = new File(['x'], 'portada.png', { type: 'image/png' });
    Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 });

    fireEvent.change(screen.getByLabelText('Archivo de portada'), { target: { files: [file] } });

    expect((await screen.findByRole('alert')).textContent).toContain('5 MiB');
    expect(screen.queryByText('Reintentar')).toBeNull();
    expect(actions.onUploadCover).not.toHaveBeenCalled();
  });
});

describe('portada rechazada por el servidor', () => {
  it.each([
    [400, false],
    [500, true],
  ])('con un error %i, ofrece reintentar: %s', async (status, offered) => {
    actions.onUploadCover.mockRejectedValue(new ApiError('No se pudo', null, null, status));
    renderPanel();
    const file = new File(['x'], 'portada.png', { type: 'image/png' });

    fireEvent.change(screen.getByLabelText('Archivo de portada'), { target: { files: [file] } });

    await screen.findByRole('alert');
    expect(screen.queryByText('Reintentar') !== null).toBe(offered);
  });
});

describe('foco', () => {
  it.each([
    ['Eliminar', 'Conservar'],
    ['Cerrar', 'Seguir editando'],
  ])('vuelve a Guardar después de %s y %s', (open, cancel) => {
    renderPanel();
    fireEvent.change(screen.getByLabelText('Reseña'), { target: { value: 'Una maravilla' } });
    fireEvent.click(screen.getByRole('button', { name: open }));

    fireEvent.click(screen.getByText(cancel));

    expect(document.activeElement).toBe(screen.getByText('Guardar'));
  });
});

describe('detalle: lo que se anuncia y dónde queda el foco', () => {
  it('empieza en el título del libro, no en el botón de cerrar', () => {
    renderPanel();

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Rayuela' }));
  });

  it('Guardar sin cambios cierra sin decir que guardó algo', async () => {
    renderPanel();

    fireEvent.click(screen.getByText('Guardar'));

    await waitFor(() => expect(actions.onClose).toHaveBeenCalled());
    expect(actions.onSave).not.toHaveBeenCalled();
  });

  it('dice la valoración en números y conserva el foco al quitarla', () => {
    renderPanel({ rating: 3 });
    expect(screen.getByText('3 de 5')).toBeTruthy();

    fireEvent.click(screen.getByText('Quitar valoración'));

    expect(document.activeElement).toBe(screen.getByLabelText('1 estrella'));
  });

  it('anuncia dentro del panel que quitó la portada y no pierde el foco', async () => {
    renderPanel({ customCoverUrl: '/uploads/x.png' });

    fireEvent.click(screen.getByText('Quitar portada'));

    const dialog = screen.getByRole('dialog');
    expect((await within(dialog).findByText('Portada quitada.')).getAttribute('role')).toBe(
      'status',
    );
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Subir portada' }));
  });
});
