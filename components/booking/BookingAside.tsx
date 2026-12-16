'use client';

import type { Locale } from '@/lib/i18n/routing';
import { useTranslations } from 'next-intl';
import { formatLongDate, formatMoney, formatSlotTime } from '@/lib/booking/format';
import type { BookingBusinessDTO, BookingServiceDTO, SlotDTO } from '@/lib/booking/types';
import { MiniAgenda } from './MiniAgenda';

/**
 * Panel lateral del desktop: la reserva tomando forma. Al elegir hora, el bloque
 * cae en su lugar del día. En móvil no va: ahí las filas ya resueltas del flujo
 * cumplen el mismo papel.
 */
export function BookingAside({
  business,
  service,
  proName,
  slot,
  locale,
}: {
  business: BookingBusinessDTO;
  service: BookingServiceDTO | null;
  /** null = todavía no elige. */
  proName: string | null;
  slot: SlotDTO | null;
  locale: Locale;
}) {
  const t = useTranslations('booking.summary');
  const start = slot ? new Date(slot.startsAtIso) : null;

  return (
    <aside className="hidden lg:block">
      <div className="border-border rounded-card border p-6">
        <h2 className="text-ink text-lg font-semibold tracking-tight">{t('title')}</h2>

        {!service ? (
          <p className="text-ink-secondary mt-1 text-sm">{t('empty')}</p>
        ) : (
          <>
            <div className="mt-4">
              <p className="text-ink font-medium">{service.name}</p>
              {proName && <p className="text-ink-secondary text-sm">{proName}</p>}
              {start && (
                <p className="text-ink-secondary text-sm first-letter:uppercase">
                  {formatLongDate(start, business.timezone, locale)},{' '}
                  {formatSlotTime(start, business.timezone, locale)}
                </p>
              )}
            </div>

            {start && (
              <MiniAgenda
                start={start}
                durationMin={service.durationMin}
                timezone={business.timezone}
                locale={locale}
                title={service.name}
                detail={proName ?? ''}
                className="mt-4"
              />
            )}

            <dl className="border-border mt-5 flex flex-col gap-1.5 border-t pt-4">
              <div className="text-ink flex justify-between gap-4 font-semibold">
                <dt>{t('total')}</dt>
                <dd>{formatMoney(service.priceAmount, business.currency, locale)}</dd>
              </div>
            </dl>
          </>
        )}
      </div>
    </aside>
  );
}
