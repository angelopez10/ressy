import { defineRouting } from 'next-intl/routing';

/**
 * Ressy está solo en inglés y el idioma no aparece en la URL. next-intl se queda
 * porque mantiene los textos fuera de los componentes (`messages/en.json`).
 * Los links viejos con `/es` redirigen en `next.config.ts`; los de `/en`, acá.
 */
export const routing = defineRouting({
  locales: ['en'],
  defaultLocale: 'en',
  localePrefix: 'never',
  localeDetection: false,
  localeCookie: false,
});

export type Locale = (typeof routing.locales)[number];
