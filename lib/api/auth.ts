import 'server-only';

/**
 * Autenticación de la API pública (feature de Studio).
 *
 * `Authorization: Bearer rsy_live_xxx`. Se compara el SHA-256 de la clave contra
 * `api_keys.key_hash`: la clave en claro no vive en la DB, así que un volcado de
 * la tabla no permite llamar a la API de nadie.
 *
 * El gate por plan vive en `business_for_api_key` (SECURITY DEFINER): si el
 * negocio baja de Studio, sus claves dejan de resolver sin tocar nada más.
 */

import { createHash, randomBytes } from 'node:crypto';
import { createServiceClient } from '@/lib/db/service';

export const KEY_PREFIX = 'rsy_live_';

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

/** Genera una clave nueva. El claro se devuelve UNA vez y no se persiste. */
export function generateApiKey(): { key: string; hash: string; prefix: string } {
  const key = `${KEY_PREFIX}${randomBytes(24).toString('base64url')}`;
  return { key, hash: hashApiKey(key), prefix: key.slice(0, KEY_PREFIX.length + 6) };
}

export interface ApiAuthResult {
  businessId: string;
}

/**
 * Resuelve la request a un negocio, o `null` si la credencial no sirve. El
 * llamador responde 401 sin detalle: no se le dice a un atacante si la clave
 * existe pero está revocada, o si el plan no alcanza.
 */
export async function authenticateApiRequest(request: Request): Promise<ApiAuthResult | null> {
  const header = request.headers.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;

  const hash = hashApiKey(token);
  const db = createServiceClient();

  const { data: businessId } = await db.rpc('business_for_api_key', { p_key_hash: hash });
  if (!businessId) return null;

  // Best-effort: que falle no invalida la request.
  await db.rpc('touch_api_key', { p_key_hash: hash });

  return { businessId };
}

/** 401 uniforme para toda la API. */
export function unauthorized(): Response {
  return Response.json(
    { error: 'unauthorized', message: 'Missing or invalid API key.' },
    { status: 401, headers: { 'www-authenticate': 'Bearer' } },
  );
}
