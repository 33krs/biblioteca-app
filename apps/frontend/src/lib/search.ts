import type { UserBook } from '../types';

// Readers often type without accents, especially on phones.
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function matchesQuery({ book }: Pick<UserBook, 'book'>, query: string): boolean {
  const needle = fold(query.trim());
  return fold(book.title).includes(needle) || fold(book.author).includes(needle);
}
