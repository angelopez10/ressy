import { NextResponse } from 'next/server';
import { randomBytes, createHmac } from 'node:crypto';
import { getDashboardContext } from '@/lib/dashboard/context';
import { canUseFeature } from '@/lib/plans/config';
import { buildAuthUrl } from '@/lib/calendar/google/api';
import { getGoogleConfig } from '@/lib/calendar/env';

/**
 * Inicio del OAuth de Google Calendar para UN profesional del negocio.
 *
 * El `state` va FIRMADO (HMAC con el secret de la app) y lleva business_id +
 * staff_member_id: la vuelta no puede ser manipulada para conectar el calendario
 * de un profesional de otro negocio.
 */
export async function GET(request: Request) {
  const ctx = await getDashboardContext();
  if (!ctx || (ctx.role !== 'owner' && ctx.role !== 'admin')) {
    return NextResponse.json({ error: 'not_authorized' }, { status: 403 });
  }
  if (!canUseFeature(ctx.tier, 'googleCalendar')) {
    return NextResponse.json({ error: 'plan_required' }, { status: 403 });
  }

  const config = getGoogleConfig();
  if (!config) return NextResponse.json({ error: 'unconfigured' }, { status: 503 });

  const staffMemberId = new URL(request.url).searchParams.get('staff');
  if (!staffMemberId) return NextResponse.json({ error: 'staff_required' }, { status: 400 });

  const nonce = randomBytes(12).toString('base64url');
  const payload = `${ctx.business.id}:${staffMemberId}:${nonce}`;
  const signature = createHmac('sha256', config.clientSecret).update(payload).digest('base64url');

  return NextResponse.redirect(buildAuthUrl(config, `${payload}:${signature}`));
}
