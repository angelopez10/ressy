'use server';

/**
 * Gestión de credenciales de API y webhooks salientes (feature de Studio).
 *
 * La clave en claro se devuelve UNA sola vez, en la respuesta de creación. No se
 * guarda ni se puede volver a mostrar: perderla significa rotarla. Los secrets
 * de webhook se guardan cifrados y tampoco vuelven al cliente después del alta.
 */

import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { createServiceClient } from '@/lib/db/service';
import { generateApiKey } from '@/lib/api/auth';
import { encryptToken } from '@/lib/payments/crypto';
import { canUseFeature } from '@/lib/plans/config';
import { getWritableDashboardContext } from './context';

export type ApiKeyResult =
  | { ok: true; key?: string; secret?: string }
  | { ok: false; error: string };

async function requireStudioAdmin() {
  const ctx = await getWritableDashboardContext();
  if (!ctx || (ctx.role !== 'owner' && ctx.role !== 'admin')) return null;
  if (!canUseFeature(ctx.tier, 'apiWebhooks')) return null;
  return ctx;
}

export async function createApiKey(rawName: unknown): Promise<ApiKeyResult> {
  const ctx = await requireStudioAdmin();
  if (!ctx) return { ok: false, error: 'apiPlan' };

  const name = z.string().trim().min(1).max(60).safeParse(rawName);
  if (!name.success) return { ok: false, error: 'nameRequired' };

  const { key, hash, prefix } = generateApiKey();
  const db = createServiceClient();
  const { error } = await db.from('api_keys').insert({
    business_id: ctx.business.id,
    name: name.data,
    key_hash: hash,
    key_prefix: prefix,
  });
  if (error) return { ok: false, error: 'generic' };

  // Única vez que la clave existe en claro fuera de la máquina del negocio.
  return { ok: true, key };
}

export async function revokeApiKey(id: string): Promise<ApiKeyResult> {
  const ctx = await requireStudioAdmin();
  if (!ctx) return { ok: false, error: 'apiPlan' };

  const parsed = z.guid().safeParse(id);
  if (!parsed.success) return { ok: false, error: 'generic' };

  const db = createServiceClient();
  const { error } = await db
    .from('api_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', parsed.data)
    // Defensa de tenant: service role no pasa por RLS.
    .eq('business_id', ctx.business.id);
  return error ? { ok: false, error: 'generic' } : { ok: true };
}

const endpointSchema = z.object({
  url: z.url().max(500).refine((u) => u.startsWith('https://'), { message: 'urlHttps' }),
  events: z
    .array(z.enum(['booking.created', 'booking.rescheduled', 'booking.cancelled', 'booking.completed']))
    .min(1, 'eventsRequired'),
});

export async function createWebhookEndpoint(raw: unknown): Promise<ApiKeyResult> {
  const ctx = await requireStudioAdmin();
  if (!ctx) return { ok: false, error: 'apiPlan' };

  const parsed = endpointSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'generic' };

  const secret = `whsec_${randomBytes(24).toString('base64url')}`;
  const db = createServiceClient();
  const { error } = await db.from('webhook_endpoints').insert({
    business_id: ctx.business.id,
    url: parsed.data.url,
    secret_enc: encryptToken(secret),
    events: parsed.data.events,
  });
  if (error) return { ok: false, error: 'generic' };

  // Igual que la API key: el secret se muestra una vez, para configurar el receptor.
  return { ok: true, secret };
}

export async function deleteWebhookEndpoint(id: string): Promise<ApiKeyResult> {
  const ctx = await requireStudioAdmin();
  if (!ctx) return { ok: false, error: 'apiPlan' };

  const parsed = z.guid().safeParse(id);
  if (!parsed.success) return { ok: false, error: 'generic' };

  const db = createServiceClient();
  const { error } = await db
    .from('webhook_endpoints')
    .delete()
    .eq('id', parsed.data)
    .eq('business_id', ctx.business.id);
  return error ? { ok: false, error: 'generic' } : { ok: true };
}
