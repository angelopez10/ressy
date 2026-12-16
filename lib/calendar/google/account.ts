import 'server-only';

/**
 * Cuentas de Google Calendar por profesional: guardado CIFRADO de los tokens y
 * entrega de un access token válido (refrescando cuando toca).
 *
 * Los tokens no salen de esta capa ni se loguean. Si el refresco falla, la cuenta
 * pasa a `error` y el dashboard pide reconectar, en vez de fallar en silencio en
 * cada cálculo de disponibilidad.
 */

import type { ServiceClient } from '@/lib/db/service';
import { decryptToken, encryptToken } from '@/lib/payments/crypto';
import { getGoogleConfig } from '../env';
import { refreshAccessToken, type GoogleTokens } from './api';

/** Margen para no usar un token que está por vencer a mitad de una request. */
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

export interface GoogleAccountRow {
  staffMemberId: string;
  businessId: string;
  calendarId: string;
  status: 'connected' | 'disconnected' | 'error';
  writeEnabled: boolean;
  email: string | null;
}

/** Alta o actualización de la conexión de un profesional tras el consentimiento. */
export async function saveGoogleAccount(
  db: ServiceClient,
  args: {
    staffMemberId: string;
    businessId: string;
    tokens: GoogleTokens;
    /** Al reconectar, Google puede no mandar refresh_token: se conserva el previo. */
    fallbackRefreshToken?: string | null;
  },
): Promise<void> {
  const refresh = args.tokens.refreshToken ?? args.fallbackRefreshToken;
  if (!refresh) {
    // Sin refresh token la conexión moriría en una hora: mejor fallar de una.
    throw new Error('Google no devolvió refresh_token; hay que reconectar con prompt=consent.');
  }

  const { error } = await db.from('google_calendar_accounts').upsert(
    {
      staff_member_id: args.staffMemberId,
      business_id: args.businessId,
      google_sub: args.tokens.sub ?? '',
      email: args.tokens.email,
      access_token_enc: encryptToken(args.tokens.accessToken),
      refresh_token_enc: encryptToken(refresh),
      scope: args.tokens.scope,
      status: 'connected',
      expires_at: args.tokens.expiresAt,
    },
    { onConflict: 'staff_member_id' },
  );
  if (error) throw new Error(`No se pudo guardar la cuenta de Google: ${error.message}`);
}

export async function disconnectGoogleAccount(
  db: ServiceClient,
  staffMemberId: string,
): Promise<void> {
  await db
    .from('google_calendar_accounts')
    .update({ status: 'disconnected' })
    .eq('staff_member_id', staffMemberId);
}

/**
 * Access token válido de un profesional, refrescando si está por vencer. Si el
 * refresh falla (consentimiento revocado, credenciales rotadas), la cuenta queda
 * en `error` y se devuelve null: el llamador degrada sin romper la reserva.
 */
export async function getValidAccessToken(
  db: ServiceClient,
  staffMemberId: string,
): Promise<{ accessToken: string; calendarId: string } | null> {
  const { data } = await db
    .from('google_calendar_accounts')
    .select('access_token_enc, refresh_token_enc, expires_at, calendar_id, status')
    .eq('staff_member_id', staffMemberId)
    .maybeSingle();

  if (!data || data.status !== 'connected') return null;

  const expiresAt = data.expires_at ? new Date(data.expires_at).getTime() : 0;
  if (expiresAt - REFRESH_MARGIN_MS > Date.now()) {
    return { accessToken: decryptToken(data.access_token_enc), calendarId: data.calendar_id };
  }

  const config = getGoogleConfig();
  if (!config) return null;

  try {
    const refreshed = await refreshAccessToken(config, decryptToken(data.refresh_token_enc));
    await db
      .from('google_calendar_accounts')
      .update({
        access_token_enc: encryptToken(refreshed.accessToken),
        expires_at: refreshed.expiresAt,
        status: 'connected',
      })
      .eq('staff_member_id', staffMemberId);
    return { accessToken: refreshed.accessToken, calendarId: data.calendar_id };
  } catch (e) {
    // Nunca se loguea el token; sí el staff para poder avisarle que reconecte.
    console.error('[google-calendar] refresh falló — cuenta marcada en error', {
      staff_member_id: staffMemberId,
      error: String(e),
    });
    await db
      .from('google_calendar_accounts')
      .update({ status: 'error' })
      .eq('staff_member_id', staffMemberId);
    return null;
  }
}

/** Conexiones activas de un negocio (para el motor y el dashboard). */
export async function getConnectedAccounts(
  db: ServiceClient,
  businessId: string,
): Promise<GoogleAccountRow[]> {
  const { data } = await db
    .from('google_calendar_accounts')
    .select('staff_member_id, business_id, calendar_id, status, write_enabled, email')
    .eq('business_id', businessId)
    .eq('status', 'connected');

  return (data ?? []).map((r) => ({
    staffMemberId: r.staff_member_id,
    businessId: r.business_id,
    calendarId: r.calendar_id,
    status: r.status as GoogleAccountRow['status'],
    writeEnabled: r.write_enabled,
    email: r.email,
  }));
}
