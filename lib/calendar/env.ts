import 'server-only';

/**
 * Config de Google Calendar. Todos son secretos de servidor (CLAUDE.md §9): sin
 * prefijo NEXT_PUBLIC_. Si falta config, la feature se reporta "no configurada"
 * y el botón de conectar queda deshabilitado con aviso — nunca a medias.
 *
 * - GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET: credenciales OAuth de la app de
 *   Ressy en Google Cloud.
 * - Los tokens de cada profesional se cifran con `RESSY_TOKEN_KEY`
 *   (`lib/payments/crypto.ts`).
 */

export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  /** Base del sitio para armar el redirect_uri. */
  appUrl: string;
}

export function getGoogleConfig(): GoogleConfig | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  };
}

export function isGoogleCalendarConfigured(): boolean {
  return getGoogleConfig() !== null;
}

/** Alcances mínimos: leer ocupación y escribir los eventos que creamos. */
export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
  'openid',
  'email',
] as const;

export function googleRedirectUri(appUrl: string): string {
  return `${appUrl}/api/calendar/google/callback`;
}
