'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Menu, X } from 'lucide-react';
import { Link } from '@/lib/i18n/navigation';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { NAV_SECTIONS, type NavSection } from './sections';
import { Wordmark } from './Wordmark';

/**
 * Navbar de la landing. Arriba del todo es parte del hero (mismo teal, texto
 * blanco); al bajar pasa a blanco y marca la sección que se está leyendo. En
 * móvil abre un menú a pantalla completa.
 */
export function MarketingNav() {
  const t = useTranslations('marketing.nav');
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const current = useCurrentSection();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Con el menú abierto la página de atrás no se mueve; Escape lo cierra, y pasar
  // a desktop también (ahí el menú no existe y el scroll quedaría bloqueado).
  useEffect(() => {
    if (!menuOpen) return;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const close = () => setMenuOpen(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close();
      menuButtonRef.current?.focus();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', close);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', close);
    };
  }, [menuOpen]);

  const onHero = !scrolled && !menuOpen;

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b transition-colors duration-250',
        onHero
          ? 'bg-accent-hover text-accent-foreground border-transparent'
          : 'bg-surface text-ink border-border',
      )}
    >
      <nav className="container-page flex h-16 items-center justify-between gap-6 lg:h-18">
        <Link href="/" aria-label="Ressy" onClick={() => setMenuOpen(false)}>
          <Wordmark />
        </Link>

        <ul className="hidden h-full items-stretch gap-8 lg:flex">
          {NAV_SECTIONS.map((id) => (
            <li key={id} className="flex">
              <a
                href={`#${id}`}
                aria-current={current === id ? 'true' : undefined}
                className="group relative flex items-center text-[15px] font-medium"
              >
                {t(`sections.${id}`)}
                <span
                  aria-hidden="true"
                  className={cn(
                    'ease-smooth absolute inset-x-0 -bottom-px h-[3px] origin-left transition-transform duration-250 group-hover:scale-x-100',
                    onHero ? 'bg-surface' : 'bg-accent',
                    current === id ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1 lg:gap-6">
          <Link
            href="/login"
            className="hidden text-[15px] font-medium underline-offset-4 hover:underline lg:block"
          >
            {t('login')}
          </Link>
          <Button
            size="sm"
            className={cn(onHero && 'bg-surface text-accent-hover hover:bg-surface-alt')}
            asChild
          >
            <Link href="/onboarding">{t('cta')}</Link>
          </Button>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="marketing-menu"
            aria-label={t(menuOpen ? 'closeMenu' : 'menu')}
            className="-mr-2.5 inline-flex size-11 items-center justify-center lg:hidden"
          >
            {menuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </nav>

      {menuOpen ? (
        <div
          id="marketing-menu"
          className="animate-fade-in bg-surface fixed inset-x-0 top-16 bottom-0 overflow-y-auto lg:hidden"
        >
          <div className="container-page flex min-h-full flex-col pt-4 pb-8">
            <ul>
              {NAV_SECTIONS.map((id) => (
                <li key={id} className="border-border border-b">
                  <a
                    href={`#${id}`}
                    onClick={() => setMenuOpen(false)}
                    className="block py-5 text-[1.75rem] leading-tight font-semibold tracking-tight"
                  >
                    {t(`sections.${id}`)}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-10">
              <div className="grid grid-cols-2 gap-2.5">
                <Button size="lg" variant="secondary" className="px-3" asChild>
                  <Link href="/login">{t('login')}</Link>
                </Button>
                <Button size="lg" className="px-3" asChild>
                  <Link href="/onboarding">{t('cta')}</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}

/** La sección que cruza el tercio superior de la pantalla, si es una del menú. */
function useCurrentSection(): NavSection | null {
  const [current, setCurrent] = useState<NavSection | null>(null);

  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        setCurrent(NAV_SECTIONS.find((id) => visible.has(id)) ?? null);
      },
      { rootMargin: '-33% 0px -66% 0px' },
    );
    for (const id of NAV_SECTIONS) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);

  return current;
}
