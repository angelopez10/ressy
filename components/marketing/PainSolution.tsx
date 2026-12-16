import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { SectionHeading } from './SectionHeading';

type Row = { day: string; time: string; chat: string; mine: boolean; ressy: string };

/**
 * La misma reserva contada dos veces sobre una sola línea de tiempo: a la
 * izquierda por WhatsApp, a la derecha con Ressy (como bloques de la agenda). Las horas son las mismas, así
 * que cada fila se lee como comparación directa.
 */
export function PainSolution() {
  const t = useTranslations('marketing.pain');
  const rows = t.raw('rows') as Row[];

  return (
    <section className="bg-surface-alt py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading title={t('title')} className="max-w-[22ch]" />

        <div className="mt-12 sm:mt-16">
          <div className="text-ink hidden grid-cols-[120px_1fr_1fr] gap-x-10 pb-4 font-semibold md:grid">
            <span />
            <span>{t('whatsapp')}</span>
            <span>{t('ressy')}</span>
          </div>

          <ol>
            {rows.map((row, i) => (
              <li
                key={row.time}
                className="border-ink/12 grid gap-x-10 gap-y-3 border-t py-6 md:grid-cols-[120px_1fr_1fr] md:items-center"
              >
                <p className="flex items-baseline gap-2 md:flex-col md:gap-0">
                  <span className="text-ink text-xl font-semibold tracking-tight">{row.time}</span>
                  {/* El día solo se escribe cuando cambia. */}
                  <span
                    className={cn(
                      'text-ink-secondary text-sm',
                      row.day === rows[i - 1]?.day && 'md:hidden',
                    )}
                  >
                    {row.day}
                  </span>
                </p>

                <div>
                  <p className="text-ink-secondary mb-1 text-sm md:sr-only">{t('whatsapp')}</p>
                  <p
                    className={cn(
                      'scroll-in text-ink w-fit max-w-[34ch] rounded-2xl px-4 py-2.5',
                      row.mine
                        ? 'bg-ink/10 origin-bottom-right rounded-br-[4px] md:ml-auto'
                        : 'bg-surface origin-bottom-left rounded-bl-[4px]',
                    )}
                  >
                    {row.chat}
                  </p>
                </div>

                <div>
                  <p className="text-accent-hover mb-1 text-sm font-medium md:sr-only">
                    {t('ressy')}
                  </p>
                  <p className="scroll-in-late bg-accent-hover text-accent-foreground rounded-input origin-left px-4 py-3 text-lg leading-snug font-medium text-pretty">
                    {row.ressy}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
