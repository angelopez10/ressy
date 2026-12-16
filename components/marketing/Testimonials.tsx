import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { SectionHeading } from './SectionHeading';

type Testimonial = { quote: string; name: string; role: string };

/**
 * Testimonios: el primero lleva el peso, los otros acompañan.
 *
 * Los quotes de `marketing.testimonials.items` son PLACEHOLDERS estructurados;
 * reemplazarlos por citas reales de beta testers cuando existan.
 */
export function Testimonials() {
  const t = useTranslations('marketing.testimonials');
  const items = t.raw('items') as Testimonial[];

  return (
    <section className="container-page py-20 sm:py-28">
      <SectionHeading title={t('title')} />

      <ul className="mt-12 grid gap-x-16 gap-y-10 sm:mt-16 lg:grid-cols-[1.4fr_1fr]">
        {items.map((item, i) => (
          <li
            key={item.name}
            className={cn(
              i === 0 ? 'lg:row-span-2' : 'border-border border-t pt-8',
              i === 1 && 'lg:border-t-0 lg:pt-0',
            )}
          >
            <figure>
              <blockquote
                className={cn(
                  'text-ink text-pretty',
                  i === 0
                    ? 'text-2xl leading-snug font-semibold tracking-tight sm:text-[2rem] sm:leading-tight'
                    : 'text-lg leading-snug',
                )}
              >
                “{item.quote}”
              </blockquote>
              <figcaption className="mt-5 text-sm">
                <span className="text-ink font-semibold">{item.name}</span>
                <span className="text-ink-secondary block">{item.role}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
