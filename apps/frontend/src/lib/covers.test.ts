import { describe, expect, it } from 'vitest';
import { COVER_INKS, coverDesign, fitSpineTitle, fitTitle } from './covers';

describe('coverDesign', () => {
  it('da siempre la misma tapa al mismo libro, sin importar mayúsculas ni espacios', () => {
    expect(coverDesign('Rayuela', 'Julio Cortázar')).toEqual(
      coverDesign(' rayuela ', 'JULIO CORTÁZAR'),
    );
  });

  it('reparte los libros entre todas las tintas de la colección', () => {
    const titles = Array.from({ length: 60 }, (_, index) => `Libro ${index}`);
    const used = new Set(titles.map((title) => coverDesign(title, 'Autora').ink.paper));

    expect(used.size).toBe(COVER_INKS.length);
  });
});

describe('fitTitle', () => {
  it('condensa los títulos largos en vez de cortarlos', () => {
    const short = fitTitle('Dune');
    const long = fitTitle('El ingenioso hidalgo don Quijote de la Mancha');

    expect(long.text).toBe('El ingenioso hidalgo don Quijote de la Mancha');
    expect(long.size).toBeLessThan(short.size);
    expect(long.stretch).toBeLessThan(short.stretch);
  });

  it('abrevia por palabra entera los títulos desmedidos', () => {
    const fit = fitTitle('palabra '.repeat(60));

    expect(fit.text.length).toBeLessThanOrEqual(111);
    expect(fit.text.endsWith('palabra…')).toBe(true);
  });
});

describe('fitSpineTitle', () => {
  it('achica los títulos largos y conserva el texto completo', () => {
    const long = fitSpineTitle('El ingenioso hidalgo don Quijote de la Mancha');

    expect(long.text).toBe('El ingenioso hidalgo don Quijote de la Mancha');
    expect(long.size).toBeLessThan(fitSpineTitle('Aura').size);
  });
});
