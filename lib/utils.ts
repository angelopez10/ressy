import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * Le enseña a tailwind-merge nuestra escala tipográfica (app/globals.css). Sin
 * esto lee `text-h2` como un COLOR y, al ver después `text-ink`, lo descarta: el
 * título se queda sin tamaño.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['display', 'h2', 'h3', 'body', 'small'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
