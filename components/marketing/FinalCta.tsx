import { useTranslations } from 'next-intl';
import { Link } from '@/lib/i18n/navigation';
import { Button } from '@/components/ui/Button';
import { DayRuler } from './DayRuler';

/** Cierre en el mismo teal del hero: la página de reservas no tiene horario. */
export function FinalCta() {
  const t = useTranslations('marketing');
  const cta = useTranslations('marketing.finalCta');

  return (
    <section className="bg-accent-hover text-accent-foreground">
      <div className="container-page py-20 sm:py-28">
        <div className="flex flex-col gap-9 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
          <h2 className="text-display max-w-[14ch] text-balance">{cta('title')}</h2>
          <div className="shrink-0">
            <Button
              size="lg"
              className="bg-surface text-accent-hover hover:bg-surface-alt w-full sm:w-auto"
              asChild
            >
              <Link href="/onboarding">{cta('cta')}</Link>
            </Button>
            <p className="mt-3 text-sm">{t('hero.micro')}</p>
          </div>
        </div>

        <DayRuler className="mt-14 sm:mt-20" />
      </div>
    </section>
  );
}
