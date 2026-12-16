import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServiceClient } from '@/lib/db/service';
import { exchangeCode } from '@/lib/calendar/google/api';
import { saveGoogleAccount } from '@/lib/calendar/google/account';
import { getGoogleConfig } from '@/lib/calendar/env';

/**
 * Vuelta del consentimiento de Google. Valida la firma del `state` ANTES de
 * canjear el código: sin eso, cualquiera podría enganchar su calendario a un
 * negocio ajeno pasando un state inventado.
 *
 * Nunca se loguea el `code` ni ningún token (CLAUDE.md §9).
 */
function verifyState(state: string, secret: string): { businessId: string; staffId: string } | null {
  const parts = state.split(':');
  if (parts.length !== 4) return null;
  const [businessId, staffId, nonce, signature] = parts as [string, string, string, string];

  const expected = createHmac('sha256', secret)
    .update(`${businessId}:${staffId}:${nonce}`)
    .digest('base64url');

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  return { businessId, staffId };
}

function backTo(appUrl: string, status: string) {
  return NextResponse.redirect(`${appUrl}/dashboard/team?google=${status}`);
}

export async function GET(request: Request) {
  const config = getGoogleConfig();
  if (!config) return NextResponse.json({ error: 'unconfigured' }, { status: 503 });

  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');

  // El usuario canceló en la pantalla de Google: vuelta digna, no un error.
  if (url.searchParams.get('error')) return backTo(config.appUrl, 'cancelled');
  if (!code || !state) return backTo(config.appUrl, 'error');

  const verified = verifyState(state, config.clientSecret);
  if (!verified) {
    console.warn('[google-calendar] state inválido en el callback');
    return backTo(config.appUrl, 'error');
  }

  const db = createServiceClient();

  // El staff debe pertenecer al negocio del state (defensa de tenant en la DB,
  // no solo en la firma).
  const { data: staff } = await db
    .from('staff_members')
    .select('id')
    .eq('id', verified.staffId)
    .eq('business_id', verified.businessId)
    .maybeSingle();
  if (!staff) return backTo(config.appUrl, 'error');

  try {
    const tokens = await exchangeCode(config, code);

    // Al reconectar, Google puede omitir el refresh_token: se conserva el previo.
    const { data: existing } = await db
      .from('google_calendar_accounts')
      .select('refresh_token_enc')
      .eq('staff_member_id', verified.staffId)
      .maybeSingle();

    await saveGoogleAccount(db, {
      staffMemberId: verified.staffId,
      businessId: verified.businessId,
      tokens,
      fallbackRefreshToken: existing
        ? // Se re-cifra en saveGoogleAccount; acá va en claro solo en memoria.
          (await import('@/lib/payments/crypto')).decryptToken(existing.refresh_token_enc)
        : null,
    });
  } catch (e) {
    console.error('[google-calendar] callback falló', {
      business_id: verified.businessId,
      staff_member_id: verified.staffId,
      error: String(e),
    });
    return backTo(config.appUrl, 'error');
  }

  return backTo(config.appUrl, 'connected');
}
