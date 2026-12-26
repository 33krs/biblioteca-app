import type { ReactNode } from 'react';
import Cover from './Cover';

// Sample covers from the collection. Decorative, so hidden from assistive tech.
const SHELVES: [string, string][][] = [
  [
    ['Don Quijote de la Mancha', 'Miguel de Cervantes'],
    ['Azul', 'Rubén Darío'],
    ['Martín Fierro', 'José Hernández'],
    ['María', 'Jorge Isaacs'],
  ],
  [
    ['Trilce', 'César Vallejo'],
    ['La Regenta', 'Leopoldo Alas'],
    ['Desolación', 'Gabriela Mistral'],
    ['Niebla', 'Miguel de Unamuno'],
  ],
  [
    ['Los de abajo', 'Mariano Azuela'],
    ['Facundo', 'Domingo F. Sarmiento'],
    ['Platero y yo', 'Juan Ramón Jiménez'],
    ['Rimas y leyendas', 'Gustavo Adolfo Bécquer'],
  ],
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-[minmax(24rem,2fr)_3fr]">
      <main className="flex flex-col justify-center bg-surface px-5 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </main>
      <div
        aria-hidden="true"
        className="-order-1 flex flex-col justify-end overflow-hidden px-4 pt-6 lg:order-none lg:h-dvh lg:justify-center lg:gap-10 lg:px-0 lg:pt-0"
      >
        {SHELVES.map((shelf, index) => (
          <div key={shelf[0][0]} className={index === 0 ? '' : 'hidden lg:block'}>
            <div className="grid grid-cols-4 items-end gap-3 lg:mx-auto lg:w-[min(80%,calc((100dvh-12rem)*0.8))] lg:gap-6">
              {shelf.map(([title, author]) => (
                <Cover key={title} title={title} author={author} />
              ))}
            </div>
            <div className="board -mx-4 lg:mx-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
