import type { ReactNode } from 'react';
import type { BookingBusinessDTO } from '@/lib/booking/types';
import { BusinessHeader } from './BusinessHeader';

/** Página del negocio con un solo mensaje (reservas en pausa, vuelta del pago). */
export function BookingNotice({
  business,
  title,
  body,
  children,
}: {
  business: BookingBusinessDTO;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <>
      <BusinessHeader business={business} />
      <div className="mx-auto w-full max-w-[1080px] px-5 py-12 sm:px-6 lg:py-16">
        <h2 className="text-h2 text-ink max-w-[22ch] text-balance">{title}</h2>
        <p className="text-ink-secondary mt-4 max-w-[56ch] text-lg text-pretty">{body}</p>
        {children}
      </div>
    </>
  );
}
