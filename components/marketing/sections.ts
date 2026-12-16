/** Secciones de la landing a las que llevan el menú y el footer. El id es el ancla. */
export const NAV_SECTIONS = ['how-it-works', 'features', 'pricing', 'faq'] as const;
export type NavSection = (typeof NAV_SECTIONS)[number];
