import { useTranslations } from 'next-intl';
import { Link } from '@/lib/i18n/navigation';
import { Button } from '@/components/ui/Button';
import { AgendaDemo } from './AgendaDemo';

/**
 * Hero de la landing. Único `h1` de la página. Una banda de color plena y, encima,
 * el producto funcionando: la agenda se apoya en el borde entre el teal y el blanco.
 */
export function Hero() {
  const t = useTranslations('marketing.hero');

  return (
    <section className="relative pb-20 sm:pb-28">
      <div aria-hidden="true" className="bg-accent-hover absolute inset-x-0 top-0 bottom-72" />

      <div className="container-page relative pt-10 sm:pt-14">
        <h1 className="text-display text-accent-foreground text-balance">
          {t.rich('title', {
            // Una oración por línea; `nb` evita que "no-shows" se parta en el guion.
            line: (chunks) => <span className="block">{chunks}</span>,
            nb: (chunks) => <span className="whitespace-nowrap">{chunks}</span>,
          })}
        </h1>

        <div className="text-accent-foreground mt-7 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
          <p className="max-w-[54ch] text-lg leading-relaxed text-pretty">{t('subtitle')}</p>

          <div className="shrink-0">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Button
                size="lg"
                className="bg-surface text-accent-hover hover:bg-surface-alt"
                asChild
              >
                <Link href="/onboarding">{t('cta')}</Link>
              </Button>
              <Button
                size="lg"
                className="border border-white/50 bg-transparent hover:border-white hover:bg-transparent"
                asChild
              >
                <a href="#how-it-works">{t('secondaryCta')}</a>
              </Button>
            </div>
            <p className="mt-3 text-sm">{t('micro')}</p>
          </div>
        </div>

        <AgendaDemo className="mt-10 lg:mt-12" />
      </div>
    </section>
  );
}
