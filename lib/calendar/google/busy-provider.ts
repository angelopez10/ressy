import 'server-only';

/**
 * `ExternalBusyProvider` real contra Google Calendar — completa la fórmula del
 * motor (`... − eventos_google_calendar`, CLAUDE.md §3). Reemplaza al no-op sin
 * tocar el motor: era exactamente para esto que existía el punto de extensión.
 *
 * Dos decisiones deliberadas:
 *
 * 1. GATEADO POR PLAN. Google Calendar es feature de Solo+; en Free ni siquiera
 *    se consulta. Si no, un Free con una conexión vieja seguiría restando
 *    ocupación externa.
 *
 * 2. DEGRADA, NO ROMPE. Si Google falla o tarda, se devuelve lo que se pudo leer
 *    en vez de reventar la búsqueda de horarios. El costo de un fallo es ofrecer
 *    un slot que el profesional tenía tomado por fuera; el costo de la
 *    alternativa es una booking page caída. El overbooking real lo sigue
 *    frenando la constraint de exclusión al confirmar.
 */

import type { BusyInterval, ExternalBusyProvider } from '@/lib/availability/types';
import { createServiceClient } from '@/lib/db/service';
import { canUseFeature } from '@/lib/plans/config';
import { getFreeBusy } from './api';
import { getConnectedAccounts, getValidAccessToken } from './account';

/** Techo de espera a Google: la booking page no puede quedarse colgada. */
const TIMEOUT_MS = 4000;

function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), TIMEOUT_MS)),
  ]);
}

export class GoogleExternalBusyProvider implements ExternalBusyProvider {
  async getBusyIntervals(query: {
    businessId: string;
    staffMemberIds: string[];
    from: Date;
    to: Date;
  }): Promise<BusyInterval[]> {
    if (query.staffMemberIds.length === 0) return [];

    const db = createServiceClient();

    // Gate por plan antes de tocar la red.
    const { data: sub } = await db
      .from('subscriptions')
      .select('tier')
      .eq('business_id', query.businessId)
      .maybeSingle();
    if (!canUseFeature(sub?.tier, 'googleCalendar')) return [];

    const accounts = (await getConnectedAccounts(db, query.businessId)).filter((a) =>
      query.staffMemberIds.includes(a.staffMemberId),
    );
    if (accounts.length === 0) return [];

    const perStaff = await Promise.all(
      accounts.map(async (account) => {
        try {
          const token = await getValidAccessToken(db, account.staffMemberId);
          if (!token) return [];
          const busy = await withTimeout(
            getFreeBusy(token.accessToken, token.calendarId, query.from, query.to),
            [],
          );
          return busy.map((slot) => ({
            staffMemberId: account.staffMemberId,
            startsAt: new Date(slot.start),
            endsAt: new Date(slot.end),
          }));
        } catch (e) {
          console.error('[google-calendar] freeBusy falló — se ignora esa agenda', {
            business_id: query.businessId,
            staff_member_id: account.staffMemberId,
            error: String(e),
          });
          return [];
        }
      }),
    );

    return perStaff.flat().filter((b) => !Number.isNaN(b.startsAt.getTime()) && b.endsAt > b.startsAt);
  }
}
