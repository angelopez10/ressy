/**
 * Interfaz `SubscriptionBilling`: cobro del PLAN DE RESSY al negocio. Es ingreso
 * SaaS y va a la cuenta de Ressy. La implementación es Paddle (`./paddle`).
 *
 * NADIE llama a la API del proveedor desde la UI o los route handlers: todo pasa
 * por acá. Los precios salen SIEMPRE de lib/plans/config.ts.
 */

import type { PlanId, BillingCycle } from '@/lib/plans/config';

export type { BillingCycle };

export type PaidTier = Exclude<PlanId, 'free'>;

/** Estado normalizado; subset del enum `subscription_status`. */
export type BillingStatus = 'active' | 'past_due' | 'unpaid' | 'canceled';

export interface PlanSelection {
  businessId: string;
  tier: PaidTier;
  cycle: BillingCycle;
  /** Asientos por sobre la base. Se ignoran en planes que no los admiten. */
  extraSeats: number;
}

export interface CreateCheckoutArgs extends PlanSelection {
  /** Cliente en el proveedor, si el negocio ya pagó antes: le ahorra escribir sus datos. */
  customerId: string | null;
  /** Desde dónde se abrió: decide a qué pantalla vuelve. */
  origin: 'dashboard' | 'onboarding';
}

/** Cuándo se cobra la diferencia al cambiar una suscripción en curso. */
export type Proration = 'now' | 'next_payment';

export interface SubscriptionInfo {
  subscriptionId: string;
  customerId: string | null;
  /** Negocio y plan que fijó Ressy al crear el cobro. `null` si no es una suscripción nuestra. */
  plan: PlanSelection | null;
  status: BillingStatus;
  /** Fin del período pagado (ISO UTC). */
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

/** Resultado de validar un webhook. `valid: false` ⇒ 401 y no se procesa. */
export type BillingWebhook =
  | { valid: false }
  | {
      valid: true;
      /** Id único del evento, para no procesar dos veces un reintento. */
      eventId: string;
      /** Suscripción afectada; `null` si el evento no es de suscripciones. */
      subscriptionId: string | null;
    };

export interface SubscriptionBilling {
  isConfigured(): boolean;

  /** Crea el cobro y devuelve la URL donde el negocio lo paga. */
  createCheckout(args: CreateCheckoutArgs): Promise<{ checkoutUrl: string }>;

  /** Suscripción creada por un checkout, o `null` si el pago todavía no la generó. */
  subscriptionForCheckout(checkoutId: string): Promise<string | null>;

  getSubscription(subscriptionId: string): Promise<SubscriptionInfo>;

  /** Cambia plan, ciclo o asientos de una suscripción en curso. */
  updateSubscription(
    subscriptionId: string,
    plan: PlanSelection,
    proration: Proration,
  ): Promise<SubscriptionInfo>;

  /** Cancela al final del período pagado. */
  cancel(subscriptionId: string): Promise<SubscriptionInfo>;

  /** Valida firma y deduce la suscripción afectada (sync, sin red). */
  verifyWebhook(headers: Headers, rawBody: string): BillingWebhook;
}
