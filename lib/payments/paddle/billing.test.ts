import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { priceWithSeats } from '@/lib/plans/config';
import { PaddleBilling, parseSubscription, planItems } from './billing';
import { verifyPaddleSignature } from './signature';

const BUSINESS = '3f1c8a52-7f0e-4c1b-9a64-2d1f6f0b8e11';
const SECRET = 'pdl_ntfset_test';

const sign = (body: string, ts: number, secret = SECRET) =>
  `ts=${ts};h1=${createHmac('sha256', secret).update(`${ts}:${body}`).digest('hex')}`;

function subscription(overrides: Record<string, unknown> = {}) {
  return {
    id: 'sub_01',
    status: 'active',
    customer_id: 'ctm_01',
    next_billed_at: '2027-01-15T00:00:00Z',
    current_billing_period: { starts_at: '2026-12-15T00:00:00Z', ends_at: '2027-01-15T00:00:00Z' },
    scheduled_change: null,
    items: planItems({ businessId: BUSINESS, tier: 'studio', cycle: 'monthly', extraSeats: 2 }),
    ...overrides,
  };
}

beforeEach(() => {
  vi.stubEnv('PADDLE_API_KEY', 'pdl_sdbx_apikey_x');
  vi.stubEnv('PADDLE_WEBHOOK_SECRET', SECRET);
  vi.stubEnv('NEXT_PUBLIC_PADDLE_CLIENT_TOKEN', 'test_x');
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://ressy.test');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('planItems', () => {
  it('cobra exactamente lo que muestra la UI, en centavos', () => {
    for (const cycle of ['monthly', 'yearly'] as const) {
      const items = planItems({ businessId: BUSINESS, tier: 'studio', cycle, extraSeats: 3 });
      const cents = items.reduce(
        (sum, i) => sum + i.quantity * Number(i.price.unit_price.amount),
        0,
      );
      expect(cents).toBe(priceWithSeats('studio', cycle, 3) * 100);
    }
  });

  it('no cobra asientos en planes que no los admiten', () => {
    expect(
      planItems({ businessId: BUSINESS, tier: 'team', cycle: 'monthly', extraSeats: 4 }),
    ).toHaveLength(1);
  });
});

describe('parseSubscription', () => {
  it('lee negocio, plan y asientos desde los precios', () => {
    expect(parseSubscription(subscription())).toEqual({
      subscriptionId: 'sub_01',
      customerId: 'ctm_01',
      plan: { businessId: BUSINESS, tier: 'studio', cycle: 'monthly', extraSeats: 2 },
      status: 'active',
      currentPeriodEnd: '2027-01-15T00:00:00Z',
      cancelAtPeriodEnd: false,
    });
  });

  it('ignora el custom_data de la suscripción: lo puede escribir el navegador', () => {
    const info = parseSubscription(
      subscription({
        custom_data: { kind: 'plan', business_id: BUSINESS, tier: 'studio', cycle: 'yearly' },
        items: [{ quantity: 1, price: { custom_data: null } }],
      }),
    );
    expect(info.plan).toBeNull();
  });

  it('una cancelación pendiente sigue activa hasta el fin del período', () => {
    const info = parseSubscription(subscription({ scheduled_change: { action: 'cancel' } }));
    expect(info).toMatchObject({ status: 'active', cancelAtPeriodEnd: true });
  });

  it('normaliza los estados de Paddle', () => {
    const status = (s: string) => parseSubscription(subscription({ status: s })).status;
    expect(status('trialing')).toBe('active');
    expect(status('past_due')).toBe('past_due');
    expect(status('paused')).toBe('unpaid');
    expect(status('canceled')).toBe('canceled');
  });
});

describe('firma del webhook', () => {
  const body = '{"event_id":"evt_1","event_type":"subscription.updated","data":{"id":"sub_01"}}';
  const now = new Date('2026-12-15T12:00:00Z');
  const ts = now.getTime() / 1000;

  it('acepta una firma válida, también durante la rotación del secreto', () => {
    expect(verifyPaddleSignature(sign(body, ts), body, SECRET, now)).toBe(true);
    const rotating = `${sign(body, ts, 'viejo')};${sign(body, ts).split(';')[1]}`;
    expect(verifyPaddleSignature(rotating, body, SECRET, now)).toBe(true);
  });

  it('rechaza cuerpo alterado, otro secreto, evento viejo o cabecera rota', () => {
    expect(verifyPaddleSignature(sign(body, ts), body + ' ', SECRET, now)).toBe(false);
    expect(verifyPaddleSignature(sign(body, ts, 'otro'), body, SECRET, now)).toBe(false);
    expect(verifyPaddleSignature(sign(body, ts - 3600), body, SECRET, now)).toBe(false);
    expect(verifyPaddleSignature('ts=;h1=', body, SECRET, now)).toBe(false);
    expect(verifyPaddleSignature(null, body, SECRET, now)).toBe(false);
  });

  it('solo sigue los eventos de suscripciones', () => {
    const billing = new PaddleBilling();
    const verify = (b: string) =>
      billing.verifyWebhook(
        new Headers({ 'paddle-signature': sign(b, Math.floor(Date.now() / 1000)) }),
        b,
      );
    expect(verify(body)).toEqual({ valid: true, eventId: 'evt_1', subscriptionId: 'sub_01' });
    expect(verify(body.replace('subscription.updated', 'transaction.paid'))).toMatchObject({
      valid: true,
      subscriptionId: null,
    });
    expect(billing.verifyWebhook(new Headers(), body)).toEqual({ valid: false });
  });
});

describe('PaddleBilling', () => {
  function mockApi(...responses: unknown[]) {
    const calls: { url: string; method: string; body: Record<string, unknown> | null }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({
        url,
        method: init.method!,
        body: init.body ? JSON.parse(String(init.body)) : null,
      });
      return Response.json({ data: responses.shift() });
    });
    return calls;
  }

  it('crea el checkout en sandbox y lo abre en nuestra página de pago', async () => {
    const calls = mockApi({ id: 'txn_01' });
    const { checkoutUrl } = await new PaddleBilling().createCheckout({
      businessId: BUSINESS,
      tier: 'team',
      cycle: 'monthly',
      extraSeats: 0,
      customerId: null,
      origin: 'onboarding',
    });
    expect(calls[0]?.url).toBe('https://sandbox-api.paddle.com/transactions');
    expect(calls[0]?.body).not.toHaveProperty('customer_id');
    expect(checkoutUrl).toBe('https://ressy.test/checkout?_ptxn=txn_01&from=onboarding');
  });

  it('cambiar de plan deshace primero una cancelación pendiente', async () => {
    const calls = mockApi(
      subscription({ scheduled_change: { action: 'cancel' } }),
      subscription(),
      subscription(),
    );
    await new PaddleBilling().updateSubscription(
      'sub_01',
      { businessId: BUSINESS, tier: 'studio', cycle: 'monthly', extraSeats: 2 },
      'next_payment',
    );
    expect(calls.map((c) => c.method)).toEqual(['GET', 'PATCH', 'PATCH']);
    expect(calls[1]?.body).toEqual({ scheduled_change: null });
    expect(calls[2]?.body?.proration_billing_mode).toBe('prorated_next_billing_period');
    expect(calls[2]?.body?.items).toHaveLength(2);
  });

  it('un error de Paddle se propaga con su código', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ error: { code: 'not_found', detail: 'nope' } }, { status: 404 }),
    );
    await expect(new PaddleBilling().getSubscription('sub_x')).rejects.toThrow('404 not_found');
  });
});
