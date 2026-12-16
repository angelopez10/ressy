import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { SectionHeading } from './SectionHeading';

type Step = { when: string; title: string; body: string };

// Los pasos suben en escalera; el título ocupa el espacio que deja el primero.
const OFFSETS = ['lg:mt-48', 'lg:mt-24', ''];

/**
 * Cómo funciona, sobre una línea de tiempo: del primer minuto a la primera
 * reserva. El `id` ancla el CTA secundario del hero.
 */
export function HowItWorks() {
  const t = useTranslations('marketing.how');
  const steps = t.raw('steps') as Step[];

  // Mismo orden que `marketing.how.steps`: lo que el dueño tiene en la mano al
  // terminar cada paso (su página, el link puesto en su perfil, una reserva).
  const results: ReactNode[] = [
    <div key="page" className="bg-surface rounded-card w-full overflow-hidden">
      <p className="bg-accent-hover text-accent-foreground px-4 py-4 text-lg font-semibold">
        {t('demo.business')}
      </p>
      <ul className="px-4">
        {(t.raw('demo.services') as string[]).map((service) => (
          <li
            key={service}
            className="border-border text-ink border-t py-2.5 font-medium first:border-t-0"
          >
            {service}
          </li>
        ))}
      </ul>
    </div>,
    <div key="bio" className="bg-surface rounded-card flex w-full items-start gap-3 p-4">
      <span className="bg-ink text-surface flex size-12 shrink-0 items-center justify-center rounded-full text-lg font-semibold">
        B
      </span>
      <p className="min-w-0 leading-snug">
        <span className="text-ink block font-semibold">{t('demo.handle')}</span>
        <span className="text-ink-secondary block text-sm">{t('demo.bio')}</span>
        <span className="text-accent-hover mt-1 block text-sm font-medium break-words">
          getressy.com/
          <wbr />
          {t('demo.slug')}
        </span>
      </p>
    </div>,
    <div
      key="booking"
      className="bg-accent-hover text-accent-foreground rounded-card w-full px-4 py-4 leading-snug"
    >
      <p className="text-lg font-semibold">{t('demo.notifTitle')}</p>
      <p className="mt-1">{t('demo.notifBody')}</p>
    </div>,
  ];

  return (
    <section id="how-it-works" className="container-page scroll-mt-16 py-20 sm:py-28">
      <SectionHeading title={t('title')} className="lg:h-0 lg:w-1/3 lg:pr-6" />

      <ol className="mt-12 grid gap-x-6 gap-y-12 sm:mt-16 lg:mt-0 lg:grid-cols-3">
        {steps.map((step, i) => (
          <li
            key={step.title}
            className={cn('grid gap-5 sm:grid-cols-2 sm:gap-8 lg:block', OFFSETS[i])}
          >
            <div
              aria-hidden="true"
              className="scroll-in bg-surface-alt rounded-card flex min-h-60 items-center p-6"
            >
              {results[i]}
            </div>
            <div className="sm:self-center lg:mt-5">
              <p className="text-accent-hover font-semibold">{step.when}</p>
              <h3 className="text-ink mt-1 text-2xl leading-tight font-semibold tracking-tight">
                {step.title}
              </h3>
              <p className="text-ink-secondary mt-2 max-w-[38ch] text-pretty">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
