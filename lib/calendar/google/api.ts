import 'server-only';

/**
 * Llamadas REST a Google (OAuth2 + Calendar v3), hechas a mano con `fetch` para
 * no sumar el SDK de Google (CLAUDE.md §2): la superficie que usamos es chica —
 * intercambiar código, refrescar token, freebusy, y CRUD de un evento.
 *
 * Ningún token se loguea nunca (§9). Los errores incluyen status + mensaje de
 * Google, que no contiene PII del cliente final.
 */

import { GOOGLE_SCOPES, googleRedirectUri, type GoogleConfig } from '../env';

const OAUTH_BASE = 'https://oauth2.googleapis.com';
const CALENDAR_BASE = 'https://www.googleapis.com/calendar/v3';

export interface GoogleTokens {
  accessToken: string;
  /** Google solo lo manda en el PRIMER consentimiento (access_type=offline). */
  refreshToken: string | null;
  /** ISO UTC. */
  expiresAt: string;
  scope: string | null;
  /** Identificador estable del usuario de Google (del id_token). */
  sub: string | null;
  email: string | null;
}

/** URL de consentimiento. `state` casa la vuelta con el profesional que conecta. */
export function buildAuthUrl(config: GoogleConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: googleRedirectUri(config.appUrl),
    response_type: 'code',
    scope: GOOGLE_SCOPES.join(' '),
    // offline + consent: necesarios para RECIBIR refresh_token de forma fiable.
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope?: string;
  id_token?: string;
}

/** Decodifica el payload de un JWT sin verificar firma: viene del canal TLS de Google. */
function decodeIdToken(idToken: string | undefined): { sub: string | null; email: string | null } {
  if (!idToken) return { sub: null, email: null };
  const payload = idToken.split('.')[1];
  if (!payload) return { sub: null, email: null };
  try {
    const json = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
    };
    return { sub: json.sub ?? null, email: json.email ?? null };
  } catch {
    return { sub: null, email: null };
  }
}

function toTokens(body: TokenResponse): GoogleTokens {
  const { sub, email } = decodeIdToken(body.id_token);
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token ?? null,
    expiresAt: new Date(Date.now() + body.expires_in * 1000).toISOString(),
    scope: body.scope ?? null,
    sub,
    email,
  };
}

async function tokenRequest(params: URLSearchParams): Promise<TokenResponse> {
  const res = await fetch(`${OAUTH_BASE}/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: params,
  });
  if (!res.ok) {
    // El body de error de Google trae `error`/`error_description`, sin secretos.
    let detail = '';
    try {
      const body = (await res.json()) as { error?: string; error_description?: string };
      detail = [body.error, body.error_description].filter(Boolean).join(' — ');
    } catch {
      /* body no-JSON */
    }
    throw new Error(`Google OAuth falló: HTTP ${res.status}${detail ? ` — ${detail}` : ''}`);
  }
  return (await res.json()) as TokenResponse;
}

/** Canjea el `code` del callback por tokens. */
export async function exchangeCode(config: GoogleConfig, code: string): Promise<GoogleTokens> {
  return toTokens(
    await tokenRequest(
      new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: googleRedirectUri(config.appUrl),
        grant_type: 'authorization_code',
      }),
    ),
  );
}

/** Renueva el access token. Google NO devuelve refresh_token acá: se conserva el guardado. */
export async function refreshAccessToken(
  config: GoogleConfig,
  refreshToken: string,
): Promise<GoogleTokens> {
  return toTokens(
    await tokenRequest(
      new URLSearchParams({
        refresh_token: refreshToken,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        grant_type: 'refresh_token',
      }),
    ),
  );
}

async function calendarFetch<T>(
  accessToken: string,
  path: string,
  init: { method: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown },
): Promise<T | null> {
  const res = await fetch(`${CALENDAR_BASE}${path}`, {
    method: init.method,
    headers: {
      authorization: `Bearer ${accessToken}`,
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  // 404/410 al borrar: el evento ya no está. Es el resultado deseado, no un error.
  if (init.method === 'DELETE' && (res.status === 404 || res.status === 410)) return null;
  if (!res.ok) {
    let detail = '';
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      detail = body.error?.message ?? '';
    } catch {
      /* body no-JSON */
    }
    throw new Error(`Google Calendar ${init.method} ${path} falló: HTTP ${res.status}${detail ? ` — ${detail}` : ''}`);
  }
  if (res.status === 204) return null;
  return (await res.json()) as T;
}

export interface FreeBusySlot {
  start: string;
  end: string;
}

/**
 * Tramos OCUPADOS de un calendario en un rango. `freeBusy` devuelve solo horarios
 * —sin títulos ni invitados—, que es exactamente lo que necesita el motor y lo
 * mínimo que podemos pedir sobre la agenda personal de alguien.
 */
export async function getFreeBusy(
  accessToken: string,
  calendarId: string,
  from: Date,
  to: Date,
): Promise<FreeBusySlot[]> {
  const body = await calendarFetch<{
    calendars?: Record<string, { busy?: FreeBusySlot[] }>;
  }>(accessToken, '/freeBusy', {
    method: 'POST',
    body: {
      timeMin: from.toISOString(),
      timeMax: to.toISOString(),
      items: [{ id: calendarId }],
    },
  });
  return body?.calendars?.[calendarId]?.busy ?? [];
}

export interface CalendarEventInput {
  summary: string;
  description?: string;
  /** UTC. */
  start: Date;
  /** UTC. */
  end: Date;
  /** IANA del negocio: Google guarda el evento en la tz correcta. */
  timezone: string;
}

function toEventBody(input: CalendarEventInput) {
  return {
    summary: input.summary,
    description: input.description,
    start: { dateTime: input.start.toISOString(), timeZone: input.timezone },
    end: { dateTime: input.end.toISOString(), timeZone: input.timezone },
    // Los recordatorios los manda Ressy; no duplicamos con los de Google.
    reminders: { useDefault: false },
  };
}

export async function createEvent(
  accessToken: string,
  calendarId: string,
  input: CalendarEventInput,
): Promise<string | null> {
  const body = await calendarFetch<{ id: string }>(
    accessToken,
    `/calendars/${encodeURIComponent(calendarId)}/events`,
    { method: 'POST', body: toEventBody(input) },
  );
  return body?.id ?? null;
}

export async function updateEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  input: CalendarEventInput,
): Promise<void> {
  await calendarFetch(
    accessToken,
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { method: 'PUT', body: toEventBody(input) },
  );
}

export async function deleteEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
): Promise<void> {
  await calendarFetch(
    accessToken,
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { method: 'DELETE' },
  );
}
