'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SectionHeading } from './SectionHeading';

type FaqItem = { q: string; a: string };

/**
 * Acordeón de FAQ, una pregunta abierta a la vez. El contenido se renderiza
 * siempre en el HTML (SSR) por SEO. La altura se anima con `grid-template-rows`
 * (0fr → 1fr), sin medir nada; `inert` saca del foco y del lector lo cerrado.
 */
export function FaqAccordion() {
  const t = useTranslations('marketing.faq');
  const items = t.raw('items') as FaqItem[];
  const [open, setOpen] = useState(0);

  return (
    <section id="faq" className="container-page scroll-mt-16 pb-20 sm:pb-28">
      <div className="border-border grid gap-10 border-t pt-20 sm:pt-28 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <SectionHeading title={t('title')} className="lg:sticky lg:top-28 lg:self-start" />

        <div>
          {items.map((item, i) => {
            const isOpen = open === i;
            const panelId = `faq-panel-${i}`;
            const buttonId = `faq-button-${i}`;
            return (
              <div key={item.q} className="border-border border-b first:-mt-5">
                <h3>
                  <button
                    type="button"
                    id={buttonId}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                    className="text-ink flex w-full items-center justify-between gap-6 py-5 text-left text-lg font-medium"
                  >
                    {item.q}
                    <ChevronDown
                      className={cn(
                        'text-ink-secondary ease-smooth size-5 shrink-0 transition-transform duration-250',
                        isOpen && '-scale-y-100',
                      )}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  inert={!isOpen}
                  className={cn(
                    'ease-smooth grid transition-[grid-template-rows,opacity] duration-250',
                    isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0',
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="text-ink-secondary max-w-[62ch] pb-6 text-pretty">{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
