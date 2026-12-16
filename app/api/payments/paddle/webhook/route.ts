import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/db/service';
import { getSubscriptionBilling } from '@/lib/payments';
import { syncSubscription } from '@/lib/payments/sync';

/**
 * Webhook de Paddle: suscripciones a los planes de Ressy.
 *
 * Firma válida o 401. El contenido del evento no se usa: se consulta el estado
 * actual de la suscripción, así da igual en qué orden lleguen los eventos.
 */
export async function POST(request: Request) {
  const billing = getSubscriptionBilling();
  const event = billing.verifyWebhook(request.headers, await request.text());
  if (!event.valid) {
    console.warn('[paddle] firma inválida: revisar PADDLE_WEBHOOK_SECRET');
    return NextResponse.json({ error: 'invalid_signature' }, { status: 401 });
  }
  if (!event.subscriptionId) return NextResponse.json({ ok: true, ignored: true });

  const db = createServiceClient();
  const key = { provider: 'paddle' as const, event_id: event.eventId };
  const { error: insertError } = await db.from('payment_webhook_events').insert(key);
  if (insertError) {
    if (insertError.code === '23505') return NextResponse.json({ ok: true, duplicate: true });
    console.error('[paddle] no se pudo registrar el evento', { message: insertError.message });
    return NextResponse.json({ error: 'db' }, { status: 500 });
  }

  let result: Awaited<ReturnType<typeof syncSubscription>> = 'error';
  try {
    result = await syncSubscription(db, await billing.getSubscription(event.subscriptionId));
  } catch (e) {
    console.error('[paddle] no se pudo consultar la suscripción', {
      subscription_id: event.subscriptionId,
      error: String(e),
    });
  }

  if (result === 'error') {
    // Se olvida el evento: si no, el reintento de Paddle pasaría por duplicado.
    await db.from('payment_webhook_events').delete().match(key);
    return NextResponse.json({ error: 'sync' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, result });
}
