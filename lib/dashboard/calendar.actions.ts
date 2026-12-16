'use server';

/**
 * Acciones de Google Calendar del dashboard. El CONECTAR vive en una route
 * handler (necesita redirect a Google); acá solo lo que se resuelve server-side.
 */

import { z } from 'zod';
import { createServiceClient } from '@/lib/db/service';
import { disconnectGoogleAccount } from '@/lib/calendar/google/account';
import { getWritableDashboardContext } from './context';

export type CalendarActionResult = { ok: true } | { ok: false; error: string };

export async function disconnectGoogle(staffMemberId: string): Promise<CalendarActionResult> {
  const ctx = await getWritableDashboardContext();
  if (!ctx || (ctx.role !== 'owner' && ctx.role !== 'admin')) {
    return { ok: false, error: 'notAuthorized' };
  }

  const id = z.guid().safeParse(staffMemberId);
  if (!id.success) return { ok: false, error: 'generic' };

  const db = createServiceClient();

  // Defensa de tenant: la tabla es RLS deny-all y se toca con service role, así
  // que el vínculo staff↔negocio se valida acá explícitamente.
  const { data: staff } = await db
    .from('staff_members')
    .select('id')
    .eq('id', id.data)
    .eq('business_id', ctx.business.id)
    .maybeSingle();
  if (!staff) return { ok: false, error: 'notFound' };

  await disconnectGoogleAccount(db, id.data);
  return { ok: true };
}
