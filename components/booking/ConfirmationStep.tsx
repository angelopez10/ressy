'use client';

import type { Locale } from '@/lib/i18n/routing';
import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/lib/i18n/navigation';
import { formatLongDate, formatSlotTime, timezoneLabel } from '@/lib/booking/format';
import { icsDataUri } from '@/lib/booking/ics';
import type { BookingBusinessDTO, BookingServiceDTO, SlotDTO } from '@/lib/booking/types';
import { Button } from '@/components/ui/Button';
import { MiniAgenda } from './MiniAgenda';

interface Props {
  business: BookingBusinessDTO;
  service: BookingServiceDTO;
  slot: SlotDTO;
  proName: string;
  locale: Locale;
  token: string;
}

/**
 * Cierre del flujo: la reserva cae en su lugar del día. Lo importante —cuándo—
 * va en grande; debajo, guardar en el calendario y gestionar sin login (token).
 */
export function ConfirmationStep({ business, service, slot, proName, locale, token }: Props) {
  const t = useTranslations('booking.confirm');
  const headingRef = useRef<HTMLHeadingElement>(null);

  // El formulario desaparece al confirmar: el foco pasa al resultado.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);

  const start = new Date(slot.startsAtIso);
  const end = new Date(slot.endsAtIso);
  const tz = business.timezone;

  const ics = icsDataUri({
    uid: token,
    start,
    end,
    title: `${service.name} · ${business.name}`,
    description: `${service.name} — ${proName}`,
    location: business.name,
  });

  return (
    <div className="mx-auto grid w-full max-w-[1080px] gap-x-16 gap-y-8 px-5 py-10 sm:px-6 md:grid-cols-2 md:items-center lg:py-16">
      <div>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-success text-lg font-semibold outline-none"
        >
          {t('title')}
        </h2>
        <p className="text-h2 text-ink mt-2 text-balance">
          <span className="block first-letter:uppercase">{formatLongDate(start, tz, locale)}</span>
          <span className="block">{formatSlotTime(start, tz, locale)}</span>
        </p>
        <p className="text-ink mt-4">
          {service.name}, {proName}
        </p>
        <p className="text-ink-secondary text-sm">{timezoneLabel(tz, start)}</p>
        <p className="text-ink-secondary mt-4 max-w-[44ch]">{t('body')}</p>

        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
          <Button asChild>
            <a href={ics} download={`${business.slug}.ics`}>
              {t('addToCalendar')}
            </a>
          </Button>
          <Button asChild variant="secondary">
            <Link href={`/${business.slug}/manage/${token}`}>{t('manage')}</Link>
          </Button>
        </div>
      </div>

      <MiniAgenda
        start={start}
        durationMin={service.durationMin}
        timezone={tz}
        locale={locale}
        title={service.name}
        detail={proName}
        className="max-md:row-start-1"
      />
    </div>
  );
}
