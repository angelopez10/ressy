import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

/**
 * Navegación de la app. Usar SIEMPRE estos en vez de los de `next/link` /
 * `next/navigation`, salvo en `/admin`, que vive fuera de next-intl.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
