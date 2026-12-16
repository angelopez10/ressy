import 'server-only';

/**
 * Dirección de ESCRITURA del "Google Calendar 2 vías": cada reserva de Ressy se
 * refleja como evento en el calendario del profesional, y se actualiza/borra
 * cuando la reserva cambia de hora o se cancela.
 *
 * Reglas:
 *  - Best-effort SIEMPRE. Un fallo de Google no puede voltear una reserva ya
 *    confirmada ni bloquear la respuesta al cliente. Se loguea con contexto de
 *    negocio (§6) y se sigue; la reserva vive en Ressy, que es la autoridad.
 *  - Gateado por plan: feature de Solo+ (`googleCalendar`).
 *  - Sin PII en el evento más allá del nombre del cliente, que es justamente lo
 *    que el profesional necesita ver en su agenda. Nada de email/teléfono (§9).
 */

import type { ServiceClient } from '@/lib/db/service';
import { createServiceClient } from '@/lib/db/service';
import { canUseFeature } from '@/lib/plans/config';
import { createEvent, deleteEvent, updateEvent } from './api';
import { getValidAccessToken } from './account';

interface BookingForSync {
  id: string;
  businessId: string;
  staffMemberId: string | null;
  startsAt: string;
  endsAt: string;
  timezone: string;
  serviceName: string;
  customerName: string | null;
  googleEventId: string | null;
  writeEnabled: boolean;
  tier: string | null;
}

/**
 * Carga lo mínimo para sincronizar una reserva. Consultas separadas en vez de
 * embeds de PostgREST: los tipos generados no declaran relaciones, así que un
 * embed obligaría a castear a `unknown` y perderíamos el chequeo real.
 */
async function loadBooking(db: ServiceClient, bookingId: string): Promise<BookingForSync | null> {
  const { data: b } = await db
    .from('bookings')
    .select('id, business_id, staff_member_id, service_id, customer_id, starts_at, ends_at, google_event_id')
    .eq('id', bookingId)
    .maybeSingle();
  if (!b) return null;

  const [{ data: biz }, { data: svc }, { data: cust }, { data: sub }, { data: account }] =
    await Promise.all([
      db.from('businesses').select('timezone').eq('id', b.business_id).maybeSingle(),
      db.from('services').select('name').eq('id', b.service_id).maybeSingle(),
      db.from('customers').select('full_name').eq('id', b.customer_id).maybeSingle(),
      db.from('subscriptions').select('tier').eq('business_id', b.business_id).maybeSingle(),
      b.staff_member_id
        ? db
            .from('google_calendar_accounts')
            .select('write_enabled, status')
            .eq('staff_member_id', b.staff_member_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  return {
    id: b.id,
    businessId: b.business_id,
    staffMemberId: b.staff_member_id,
    startsAt: b.starts_at,
    endsAt: b.ends_at,
    timezone: biz?.timezone ?? 'UTC',
    serviceName: svc?.name ?? '',
    customerName: cust?.full_name ?? null,
    googleEventId: b.google_event_id,
    writeEnabled: account?.status === 'connected' && account.write_enabled !== false,
    tier: sub?.tier ?? null,
  };
}

function eventInput(b: BookingForSync) {
  return {
    summary: b.customerName ? `${b.serviceName} · ${b.customerName}` : b.serviceName,
    description: 'Reserva de Ressy',
    start: new Date(b.startsAt),
    end: new Date(b.endsAt),
    timezone: b.timezone,
  };
}

/**
 * Crea o actualiza el evento espejo de una reserva. Idempotente: si ya hay
 * `google_event_id` actualiza en vez de duplicar (clave con los reintentos de
 * Inngest, que pueden ejecutar el mismo paso dos veces).
 */
export async function syncBookingToGoogle(bookingId: string): Promise<void> {
  const db = createServiceClient();
  const booking = await loadBooking(db, bookingId);
  if (!booking || !booking.staffMemberId) return;
  if (!canUseFeature(booking.tier, 'googleCalendar') || !booking.writeEnabled) return;

  try {
    const token = await getValidAccessToken(db, booking.staffMemberId);
    if (!token) return;

    if (booking.googleEventId) {
      await updateEvent(token.accessToken, token.calendarId, booking.googleEventId, eventInput(booking));
    } else {
      const eventId = await createEvent(token.accessToken, token.calendarId, eventInput(booking));
      if (eventId) {
        await db.from('bookings').update({ google_event_id: eventId }).eq('id', booking.id);
      }
    }
    await db
      .from('google_calendar_accounts')
      .update({ last_sync_at: new Date().toISOString() })
      .eq('staff_member_id', booking.staffMemberId);
  } catch (e) {
    // Best-effort: la reserva es válida aunque el espejo falle.
    console.error('[google-calendar] sync de reserva falló', {
      business_id: booking.businessId,
      booking_id: booking.id,
      error: String(e),
    });
  }
}

/** Borra el evento espejo (cancelaciones). Si ya no existe en Google, no falla. */
export async function removeBookingFromGoogle(bookingId: string): Promise<void> {
  const db = createServiceClient();
  const booking = await loadBooking(db, bookingId);
  if (!booking?.googleEventId || !booking.staffMemberId) return;

  try {
    const token = await getValidAccessToken(db, booking.staffMemberId);
    if (!token) return;
    await deleteEvent(token.accessToken, token.calendarId, booking.googleEventId);
    await db.from('bookings').update({ google_event_id: null }).eq('id', booking.id);
  } catch (e) {
    console.error('[google-calendar] borrado de evento falló', {
      business_id: booking.businessId,
      booking_id: booking.id,
      error: String(e),
    });
  }
}
