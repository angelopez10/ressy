'use server';

/**
 * Suscripción del negocio a un plan de Ressy (Paddle, vía `SubscriptionBilling`).
 * Estas acciones piden cambios al proveedor; el plan guardado en la DB solo se
 * mueve con el estado que el proveedor devuelve (`syncSubscription`).
 */

import { createServiceClient } from '@/lib/db/service';
import { getSubscriptionBilling } from '@/lib/payments';
import type { PaidTier, SubscriptionInfo } from '@/lib/payments/billing.types';
import { syncSubscription } from '@/lib/payments/sync';
import { allowsExtraSeats, staffLimitWithSeats } from '@/lib/plans/config';
import { getWritableDashboardContext } from './context';

type ActionResult = { ok: true } | { ok: false; error: string };
/** `checkoutUrl: null` ⇒ ya estaba suscrito y el cambio quedó hecho, sin checkout. */
type UpgradeResult = { ok: true; checkoutUrl: string | null } | { ok: false; error: string };

const PAID_TIERS: readonly string[] = ['solo', 'team', 'studio'] satisfies PaidTier[];
const isPaidTier = (tier: string): tier is PaidTier => PAID_TIERS.includes(tier);

/** Contexto de dueño/admin + su suscripción. `null` si no puede tocar el billing. */
async function loadSubscription() {
  // Escritura ⇒ contexto escribible: bloquea la impersonación de soporte.
  const ctx = await getWritableDashboardContext();
  if (!ctx || (ctx.role !== 'owner' && ctx.role !== 'admin')) return null;

  const db = createServiceClient();
  const { data: sub } = await db
    .from('subscriptions')
    .select('status, paddle_subscription_id, paddle_customer_id, billing_cycle, extra_seats')
    .eq('business_id', ctx.business.id)
    .maybeSingle();
  return { ctx, db, sub, businessId: ctx.business.id };
}

/** Pide un cambio al proveedor y guarda el estado que devuelve. */
async function applyChange(
  db: ReturnType<typeof createServiceClient>,
  businessId: string,
  change: () => Promise<SubscriptionInfo>,
): Promise<ActionResult> {
  try {
    const result = await syncSubscription(db, await change());
    return result === 'error' ? { ok: false, error: 'apply' } : { ok: true };
  } catch (e) {
    console.error('[billing] el proveedor rechazó el cambio', {
      business_id: businessId,
      error: String(e),
    });
    return { ok: false, error: 'providerError' };
  }
}

/**
 * Contrata un plan pago o cambia el actual. Sin suscripción, devuelve la URL del
 * checkout. Con una en curso la modifica y cobra ahora la diferencia prorrateada:
 * abrir otro checkout dejaría al negocio pagando dos.
 */
export async function startSubscriptionUpgrade(
  tier: string,
  cycle: string,
  origin: 'dashboard' | 'onboarding' = 'dashboard',
): Promise<UpgradeResult> {
  const loaded = await loadSubscription();
  if (!loaded) return { ok: false, error: 'notAuthorized' };
  const { db, sub, businessId } = loaded;

  if (!isPaidTier(tier)) return { ok: false, error: 'invalidTier' };
  if (cycle !== 'monthly' && cycle !== 'yearly') return { ok: false, error: 'invalidCycle' };

  const billing = getSubscriptionBilling();
  if (!billing.isConfigured()) return { ok: false, error: 'unconfigured' };

  const extraSeats = allowsExtraSeats(tier) ? (sub?.extra_seats ?? 0) : 0;
  const plan = { businessId, tier, cycle, extraSeats } as const;

  // 'unpaid' = Paddle dejó de cobrarla y no admite cambios: se contrata de nuevo.
  const subscriptionId = sub?.status === 'unpaid' ? null : sub?.paddle_subscription_id;
  if (subscriptionId) {
    const res = await applyChange(db, businessId, () =>
      billing.updateSubscription(subscriptionId, plan, 'now'),
    );
    return res.ok ? { ok: true, checkoutUrl: null } : res;
  }

  try {
    const { checkoutUrl } = await billing.createCheckout({
      ...plan,
      customerId: sub?.paddle_customer_id ?? null,
      origin: origin === 'onboarding' ? 'onboarding' : 'dashboard',
    });
    return { ok: true, checkoutUrl };
  } catch (e) {
    console.error('[billing] no se pudo crear el checkout', {
      business_id: businessId,
      tier,
      error: String(e),
    });
    return { ok: false, error: 'providerError' };
  }
}

/**
 * Al volver del checkout, consulta el pago y aplica el plan sin esperar al webhook.
 * El id viene de la URL, así que se comprueba que la suscripción sea del negocio.
 */
export async function confirmCheckout(
  checkoutId: string,
): Promise<{ status: 'active' | 'pending' | 'error' }> {
  const loaded = await loadSubscription();
  if (!loaded || !/^txn_[a-z\d]+$/.test(checkoutId)) return { status: 'error' };
  const { db, businessId } = loaded;

  const billing = getSubscriptionBilling();
  try {
    const subscriptionId = await billing.subscriptionForCheckout(checkoutId);
    if (!subscriptionId) return { status: 'pending' };
    const info = await billing.getSubscription(subscriptionId);
    if (info.plan?.businessId !== businessId) return { status: 'error' };
    return { status: (await syncSubscription(db, info)) === 'error' ? 'error' : 'active' };
  } catch (e) {
    console.error('[billing] no se pudo confirmar el checkout', {
      business_id: businessId,
      error: String(e),
    });
    return { status: 'error' };
  }
}

/**
 * Cambia los profesionales por sobre la base del plan (solo Studio). Rigen de
 * inmediato y la diferencia se suma al próximo cobro.
 */
export async function setExtraSeats(seats: number): Promise<ActionResult> {
  const loaded = await loadSubscription();
  if (!loaded) return { ok: false, error: 'notAuthorized' };
  const { ctx, db, sub, businessId } = loaded;

  if (!Number.isInteger(seats) || seats < 0 || seats > 85)
    return { ok: false, error: 'invalidSeats' };
  const { tier } = ctx;
  if (!isPaidTier(tier) || !allowsExtraSeats(tier)) return { ok: false, error: 'seatsPlan' };
  const subscriptionId = sub?.paddle_subscription_id;
  if (!subscriptionId) return { ok: false, error: 'noSubscription' };
  if (sub.extra_seats === seats) return { ok: true };

  // No se baja del cupo en uso: sería dejar de cobrar por gente que sigue trabajando.
  const { count, error } = await db
    .from('staff_members')
    .select('id', { count: 'exact', head: true })
    .eq('business_id', businessId)
    .eq('is_active', true);
  if (error || count === null) return { ok: false, error: 'apply' };
  if (staffLimitWithSeats(tier, seats) < count) return { ok: false, error: 'seatsBelowUsage' };

  const cycle = sub.billing_cycle === 'yearly' ? 'yearly' : 'monthly';
  return applyChange(db, businessId, () =>
    getSubscriptionBilling().updateSubscription(
      subscriptionId,
      { businessId, tier, cycle, extraSeats: seats },
      'next_payment',
    ),
  );
}

/** Cancela al final del período pagado; hasta entonces el negocio conserva su plan. */
export async function cancelSubscription(): Promise<ActionResult> {
  const loaded = await loadSubscription();
  if (!loaded) return { ok: false, error: 'notAuthorized' };
  const { db, sub, businessId } = loaded;
  const subscriptionId = sub?.paddle_subscription_id;
  if (!subscriptionId) return { ok: false, error: 'noSubscription' };

  return applyChange(db, businessId, () => getSubscriptionBilling().cancel(subscriptionId));
}
