import { Schibsted_Grotesk } from 'next/font/google';

/**
 * Una sola familia para todo el producto (CLAUDE.md §5). Es variable, así que los
 * pesos intermedios (500, 700) son reales y no el redondeo al corte más cercano.
 *
 * Vive aquí porque hay dos layouts raíz que emiten su propio `<html>`
 * (`app/[locale]` y `app/(superadmin)`) y ambos deben cargar la misma fuente.
 */
export const brandFont = Schibsted_Grotesk({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-brand',
});
