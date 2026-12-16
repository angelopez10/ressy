import 'server-only';

/**
 * Webhooks SALIENTES: Ressy avisando a los sistemas del negocio (feature de
 * Studio).
 *
 * Se firma cada envío con HMAC-SHA256 sobre `{timestamp}.{body}` y se manda en
 * `x-ressy-signature`, con el timestamp aparte: el receptor puede verificar
 * origen Y rechazar replays viejos. Es el mismo contrato que nos exigen a
 * nosotros los proveedores de pago, y por las mismas razones.
 *
 * Best-effort y no bloqueante: un endpoint caído del negocio no puede voltear
 * una reserva. Los fallos se registran en `webhook_endpoints.last_error` para
 * que el negocio los vea en su panel.
 */

import { createHmac } from 'node:crypto';
import { createServiceClient } from '@/lib/db/service';
import { decryptToken } from '@/lib/payments/crypto';
import { canUseFeature } from '@/lib/plans/config';

export type WebhookEvent =
  | 'booking.created'
  | 'booking.rescheduled'
  | 'booking.cancelled'
  | 'booking.completed';

const TIMEOUT_MS = 5000;

export function signPayload(secret: string, timestamp: string, body: string): string {
  return createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
}

/**
 * Entrega un evento a todos los endpoints activos del negocio suscritos a él.
 * Un solo intento: los reintentos serían un job aparte con backoff, y prometer
 * "reintentamos" sin implementarlo sería peor que no prometerlo.
 */
export async function deliverWebhook(
  businessId: string,
  event: WebhookEvent,
  payload: Record<string, unknown>,
): Promise<void> {
  const db = createServiceClient();

  const { data: sub } = await db
    .from('subscriptions')
    .select('tier')
    .eq('business_id', businessId)
    .maybeSingle();
  if (!canUseFeature(sub?.tier, 'apiWebhooks')) return;

  const { data: endpoints } = await db
    .from('webhook_endpoints')
    .select('id, url, secret_enc, events')
    .eq('business_id', businessId)
    .eq('is_active', true);

  const targets = (endpoints ?? []).filter((e) => e.events.includes(event));
  if (targets.length === 0) return;

  const body = JSON.stringify({ event, createdAt: new Date().toISOString(), data: payload });
  const timestamp = String(Math.floor(Date.now() / 1000));

  await Promise.all(
    targets.map(async (endpoint) => {
      try {
        const signature = signPayload(decryptToken(endpoint.secret_enc), timestamp, body);
        const res = await fetch(endpoint.url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-ressy-event': event,
            'x-ressy-timestamp': timestamp,
            'x-ressy-signature': signature,
          },
          body,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        await db
          .from('webhook_endpoints')
          .update({ last_error: res.ok ? null : `HTTP ${res.status}` })
          .eq('id', endpoint.id);
      } catch (e) {
        // La URL es del negocio: no hay secretos nuestros en el mensaje de error.
        await db
          .from('webhook_endpoints')
          .update({ last_error: String(e).slice(0, 200) })
          .eq('id', endpoint.id);
      }
    }),
  );
}
