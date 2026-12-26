import type { ReadingStatus, UserBook } from '../types';

export const STATUS_LABEL: Record<ReadingStatus, string> = {
  TO_READ: 'Por leer',
  READING: 'Leyendo',
  READ: 'Leído',
};

export const STATUSES: ReadingStatus[] = ['TO_READ', 'READING', 'READ'];

export interface CoverInk {
  paper: string;
  text: string;
  figure: string;
}

// Two-ink printing: a paper color and one figure color, like a paperback series.
export const COVER_INKS: CoverInk[] = [
  { paper: '#C93A28', text: '#FFFFFF', figure: '#E79AB0' },
  { paper: '#E5AC25', text: '#1B2B29', figure: '#C93A28' },
  { paper: '#1F6B52', text: '#FFFFFF', figure: '#E5AC25' },
  { paper: '#E79AB0', text: '#1B2B29', figure: '#1F6B52' },
];

export const FIGURE_COUNT = 6;

function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) {
    value ^= char.codePointAt(0)!;
    value = Math.imul(value, 16777619);
  }
  // Extra mixing: the low bits alone would repeat colors for similar titles.
  value ^= value >>> 15;
  value = Math.imul(value, 2246822507);
  return (value ^ (value >>> 13)) >>> 0;
}

export interface CoverDesign {
  ink: CoverInk;
  figure: number;
  flipped: boolean;
  spineWidth: number;
  spineHeight: number;
}

// The same title and author always produce the same cover.
export function coverDesign(title: string, author: string): CoverDesign {
  const seed = hash(`${title.trim().toLowerCase()}|${author.trim().toLowerCase()}`);
  return {
    ink: COVER_INKS[seed % COVER_INKS.length],
    figure: (seed >>> 4) % FIGURE_COUNT,
    flipped: ((seed >>> 9) & 1) === 1,
    spineWidth: 44 + ((seed >>> 11) % 4) * 6,
    spineHeight: 86 + ((seed >>> 15) % 5) * 3,
  };
}

export interface TitleFit {
  text: string;
  /** Percentage of the cover width. */
  size: number;
  /** Archivo width axis, 62 to 125. */
  stretch: number;
}

const TITLE_WIDTH = 82;
const TITLE_HEIGHT = 62;
const LINE_HEIGHT = 0.98;
const MAX_TITLE_LENGTH = 110;
const STRETCHES = [125, 100, 80, 62];

// Approximate advance width in em at 100% stretch and heavy weight, rounded up.
function charWidth(char: string): number {
  if (/[ijl.,:;'|!¡íì]/.test(char)) return 0.34;
  if (/[ftr\s()-]/.test(char)) return 0.44;
  if (/[mwMW@%—]/.test(char)) return 0.98;
  if (/[A-ZÁÉÍÓÚÑ0-9&?¿]/.test(char)) return 0.74;
  return 0.62;
}

function textWidth(text: string): number {
  let width = 0;
  for (const char of text) width += charWidth(char);
  return width;
}

function countLines(words: number[], available: number): number {
  const space = charWidth(' ');
  let lines = 1;
  let used = 0;
  for (const word of words) {
    if (word > available) return Infinity;
    const next = used === 0 ? word : used + space + word;
    if (next > available) {
      lines += 1;
      used = word;
    } else {
      used = next;
    }
  }
  return lines;
}

function tidy(rawTitle: string, maxLength: number): string {
  const title = rawTitle.trim().replace(/\s+/g, ' ');
  if (title.length <= maxLength) return title;
  return `${title.slice(0, maxLength).replace(/\s+\S*$/, '')}…`;
}

// Spines have room for one large line or two smaller ones.
export function fitSpineTitle(rawTitle: string): { text: string; size: number } {
  const text = tidy(rawTitle, 58);
  if (text.length <= 20) return { text, size: 22 };
  return { text, size: text.length <= 40 ? 17 : 14 };
}

// Picks the largest size that fits, and the widest letterforms at that size, so
// short titles spread out and long ones condense instead of being cut.
export function fitTitle(rawTitle: string): TitleFit {
  const text = tidy(rawTitle, MAX_TITLE_LENGTH);
  const words = text.split(' ').map(textWidth);

  for (let size = 26; size >= 7; size -= 1) {
    for (const stretch of STRETCHES) {
      const available = TITLE_WIDTH / size / (stretch / 100);
      if (countLines(words, available) * size * LINE_HEIGHT <= TITLE_HEIGHT) {
        return { text, size, stretch };
      }
    }
  }
  return { text, size: 7, stretch: 62 };
}

export function coverUrlOf(userBook: UserBook): string | null {
  return userBook.customCoverUrl || userBook.book.defaultCoverUrl || null;
}
