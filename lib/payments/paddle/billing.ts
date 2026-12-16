import 'server-only';

/**
 * `SubscriptionBilling` con Paddle Billing. Paddle es el vendedor ante el negocio
 * (merchant of record): cobra en todo el mundo y se encarga de los impuestos.
 *
 * No hay catálogo en el panel de Paddle: cada cobro lleva su precio armado desde
 * lib/plans/config.ts, que sigue siendo la única fuente de precios.
 *
 * El negocio y el plan viajan en `custom_data` DEL PRECIO, no de la transacción ni
 * de la suscripción. Con el token de cliente (público) se puede abrir un checkout
 * con un `custom_data` propio; un precio, en cambio, solo lo crea nuestra API key.
 */

import { z } from 'zod';
import { getAppUrl } from '@/lib/notifications/env';
import { allowsExtraSeats, priceFor, seatPrice, type BillingCycle } from '@/lib/plans/config';
import type {
  BillingStatus,
  BillingWebhook,
  CreateCheckoutArgs,
  PlanSelection,
  Proration,
  SubscriptionBilling,
  SubscriptionInfo,
} from '../billing.types';
import { getPaddleConfig, type PaddleConfig } from '../env';
import { verifyPaddleSignature } from './signature';

const planDataSchema = z.object({
  kind: z.literal('plan'),
  business_id: z.guid(),
  tier: z.enum(['solo', 'team', 'studio']),
  cycle: z.enum(['monthly', 'yearly']),
});
const seatDataSchema = z.object({ kind: z.literal('seat') });

const transactionSchema = z.object({ id: z.string(), subscription_id: z.string().nullish() });

const subscriptionSchema = z.object({
  id: z.string(),
  status: z.enum(['active', 'trialing', 'past_due', 'paused', 'canceled']),
  customer_id: z.string().nullish(),
  next_billed_at: z.string().nullish(),
  current_billing_period: z.object({ ends_at: z.string() }).nullish(),
  scheduled_change: z.object({ action: z.string() }).nullish(),
  items: z.array(z.object({ quantity: z.number(), price: z.object({ custom_data: z.unknown() }) })),
});

const webhookSchema = z.object({
  event_id: z.string().min(1),
  event_type: z.string(),
  data: z.object({ id: z.string() }),
});

const STATUS: Record<z.infer<typeof subscriptionSchema>['status'], BillingStatus> = {
  active: 'active',
  trialing: 'active',
  past_due: 'past_due',
  // Ressy no ofrece pausar: si Paddle pausa, es porque el cobro falló y no insiste más.
  paused: 'unpaid',
  canceled: 'canceled',
};

function priceItem(args: {
  name: string;
  product: string;
  amount: number;
  cycle: BillingCycle;
  quantity: number;
  customData: Record<string, string>;
}) {
  return {
    quantity: args.quantity,
    price: {
      name: args.name,
      description: `${args.product} (${args.name})`,
      billing_cycle: { interval: args.cycle === 'yearly' ? 'year' : 'month', frequency: 1 },
      unit_price: { amount: String(Math.round(args.amount * 100)), currency_code: 'USD' },
      // Cantidad fija: en el checkout no se pueden sumar ni quitar unidades.
      quantity: { minimum: args.quantity, maximum: args.quantity },
      custom_data: args.customData,
      product: { name: args.product, tax_category: 'saas' },
    },
  };
}

/** Ítems que se cobran por un plan. Exportada para testear que cobra lo que muestra la UI. */
export function planItems({ businessId, tier, cycle, extraSeats }: PlanSelection) {
  const name = cycle === 'yearly' ? 'Yearly' : 'Monthly';
  const items = [
    priceItem({
      name,
      product: `Ressy ${tier.charAt(0).toUpperCase()}${tier.slice(1)}`,
      amount: priceFor(tier, cycle),
      cycle,
      quantity: 1,
      customData: { kind: 'plan', business_id: businessId, tier, cycle },
    }),
  ];
  if (extraSeats > 0 && allowsExtraSeats(tier)) {
    items.push(
      priceItem({
        name,
        product: 'Ressy extra professional',
        amount: seatPrice(tier, cycle),
        cycle,
        quantity: extraSeats,
        customData: { kind: 'seat' },
      }),
    );
  }
  return items;
}

/** Entidad `subscription` de Paddle → estado normalizado. */
export function parseSubscription(raw: unknown): SubscriptionInfo {
  const sub = subscriptionSchema.parse(raw);

  let plan: PlanSelection | null = null;
  let extraSeats = 0;
  for (const item of sub.items) {
    const data = planDataSchema.safeParse(item.price.custom_data);
    if (data.success) {
      const { business_id: businessId, tier, cycle } = data.data;
      plan = { businessId, tier, cycle, extraSeats: 0 };
    } else if (seatDataSchema.safeParse(item.price.custom_data).success) {
      extraSeats += item.quantity;
    }
  }

  return {
    subscriptionId: sub.id,
    customerId: sub.customer_id ?? null,
    plan: plan && { ...plan, extraSeats },
    status: STATUS[sub.status],
    currentPeriodEnd: sub.current_billing_period?.ends_at ?? sub.next_billed_at ?? null,
    cancelAtPeriodEnd: sub.scheduled_change?.action === 'cancel',
  };
}

export class PaddleBilling implements SubscriptionBilling {
  isConfigured(): boolean {
    return getPaddleConfig() !== null;
  }

  private config(): PaddleConfig {
    const config = getPaddleConfig();
    if (!config) throw new Error('Paddle no está configurado (ver docs/paddle-setup.md).');
    return config;
  }

  private async request(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown) {
    const { apiKey, apiUrl } = this.config();
    const res = await fetch(`${apiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Paddle-Version': '1',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
    const json = (await res.json().catch(() => null)) as {
      data?: unknown;
      error?: { code?: string; detail?: string };
    } | null;
    if (!res.ok) {
      throw new Error(
        `Paddle ${method} ${path} → ${res.status} ${json?.error?.code ?? ''}: ${json?.error?.detail ?? 'sin detalle'}`,
      );
    }
    return json?.data;
  }

  async createCheckout(args: CreateCheckoutArgs): Promise<{ checkoutUrl: string }> {
    const transaction = transactionSchema.parse(
      await this.request('POST', '/transactions', {
        items: planItems(args),
        collection_mode: 'automatic',
        ...(args.customerId ? { customer_id: args.customerId } : {}),
      }),
    );
    // Paddle.js abre solo el checkout de la transacción que ve en `_ptxn`.
    const params = new URLSearchParams({ _ptxn: transaction.id, from: args.origin });
    return { checkoutUrl: `${getAppUrl()}/checkout?${params}` };
  }

  async subscriptionForCheckout(checkoutId: string): Promise<string | null> {
    const transaction = transactionSchema.parse(
      await this.request('GET', `/transactions/${encodeURIComponent(checkoutId)}`),
    );
    return transaction.subscription_id ?? null;
  }

  async getSubscription(subscriptionId: string): Promise<SubscriptionInfo> {
    return parseSubscription(
      await this.request('GET', `/subscriptions/${encodeURIComponent(subscriptionId)}`),
    );
  }

  async updateSubscription(
    subscriptionId: string,
    plan: PlanSelection,
    proration: Proration,
  ): Promise<SubscriptionInfo> {
    const path = `/subscriptions/${encodeURIComponent(subscriptionId)}`;
    // Elegir un plan deshace una cancelación pendiente.
    const current = await this.getSubscription(subscriptionId);
    if (current.cancelAtPeriodEnd) await this.request('PATCH', path, { scheduled_change: null });

    return parseSubscription(
      await this.request('PATCH', path, {
        // `items` reemplaza la lista completa, así que el plan anterior se va solo.
        items: planItems(plan),
        proration_billing_mode:
          proration === 'now' ? 'prorated_immediately' : 'prorated_next_billing_period',
      }),
    );
  }

  async cancel(subscriptionId: string): Promise<SubscriptionInfo> {
    return parseSubscription(
      await this.request('POST', `/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, {
        effective_from: 'next_billing_period',
      }),
    );
  }

  verifyWebhook(headers: Headers, rawBody: string): BillingWebhook {
    const config = getPaddleConfig();
    if (
      !config ||
      !verifyPaddleSignature(headers.get('paddle-signature'), rawBody, config.webhookSecret)
    ) {
      return { valid: false };
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return { valid: false };
    }
    const event = webhookSchema.safeParse(body);
    if (!event.success) return { valid: false };
    const { event_id: eventId, event_type: type, data } = event.data;
    return {
      valid: true,
      eventId,
      subscriptionId: type.startsWith('subscription.') ? data.id : null,
    };
  }
}
