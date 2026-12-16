import { useTranslations } from 'next-intl';
import type { BookingBusinessDTO } from '@/lib/booking/types';
import { BookingNotice } from './BookingNotice';

/**
 * Estado neutro y digno cuando el negocio no acepta reservas online (topó el
 * plan Free). REGLA NO NEGOCIABLE (CLAUDE.md §Prompt 09): jamás un error técnico
 * ni "el negocio no pagó". El cliente ve la portada del negocio y un mensaje
 * amable — nunca sabe que es un tema de plan.
 */
export function BookingUnavailable({ business }: { business: BookingBusinessDTO }) {
  const t = useTranslations('booking.unavailable');
  return <BookingNotice business={business} title={t('title')} body={t('body')} />;
}
