'use client';

import type { Locale } from '@/lib/i18n/routing';
import { useTranslations } from 'next-intl';
import { formatMoney } from '@/lib/booking/format';
import type { BookingServiceDTO } from '@/lib/booking/types';
import { OptionRow } from './OptionRow';

/** Paso 1: elegir servicio. */
export function ServiceStep({
  services,
  currency,
  locale,
  onSelect,
}: {
  services: BookingServiceDTO[];
  currency: string;
  locale: Locale;
  onSelect: (serviceId: string) => void;
}) {
  const t = useTranslations('booking.profile');

  if (services.length === 0) {
    return <p className="text-ink-secondary">{t('noServices')}</p>;
  }

  return (
    <ul>
      {services.map((s) => (
        <OptionRow
          key={s.id}
          title={s.name}
          detail={
            <>
              {s.description && <span className="block max-w-[56ch]">{s.description}</span>}
              <span>{t('minutes', { count: s.durationMin })}</span>
            </>
          }
          trailing={
            <span className="text-ink shrink-0 font-semibold">
              {formatMoney(s.priceAmount, currency, locale)}
            </span>
          }
          onClick={() => onSelect(s.id)}
        />
      ))}
    </ul>
  );
}
