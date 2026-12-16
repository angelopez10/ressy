import 'server-only';

import { commonPropsFor, trackServer } from '@/lib/analytics/server';
import type { createServiceClient } from '@/lib/db/service';
import { isPlanId, planRank, type PlanId } from '@/lib/plans/config';
import type { SubscriptionInfo } from './billing.types';

type Db = ReturnType<typeof createServiceClient>;

export type SyncResult = 'applied' | 'ignored' | 'error';

/**
 * Lleva a la DB el estado que reporta el proveedor. La usan el webhook y las
 * acciones del dashboard, así el plan cambia por un solo camino. Es idempotente:
 * siempre recibe el estado actual completo, no un delta.
 */
export async function syncSubscription(db: Db, info: SubscriptionInfo): Promise<SyncResult> {
  const { plan } = info;
  if (!plan) return 'ignored';

  // El estado anterior se lee antes de aplicar: distingue alta, upgrade y baja.
  const { data: prev } = await db
    .from('subscriptions')
    .select('tier, is_trial, status, cancel_at_period_end, paddle_subscription_id')
    .eq('business_id', plan.businessId)
    .maybeSingle();

  const { data: applied, error } = await db.rpc('subscription_apply_paddle_event', {
    p_business_id: plan.businessId,
    p_tier: plan.tier,
    p_status: info.status,
    p_subscription_id: info.subscriptionId,
    p_customer_id: info.customerId,
    p_current_period_end: info.currentPeriodEnd,
    p_cancel_at_period_end: info.cancelAtPeriodEnd,
    p_billing_cycle: plan.cycle,
    p_extra_seats: plan.extraSeats,
  });
  if (error) {
    console.error('[billing] no se pudo aplicar la suscripción', {
      business_id: plan.businessId,
      subscription_id: info.subscriptionId,
      message: error.message,
    });
    return 'error';
  }
  if (!applied) return 'ignored';

  if (prev?.paddle_subscription_id && prev.paddle_subscription_id !== info.subscriptionId) {
    // Dos checkouts pagados en paralelo: la anterior se sigue cobrando.
    console.error('[billing] el negocio tiene dos suscripciones vivas en Paddle', {
      business_id: plan.businessId,
      previous: prev.paddle_subscription_id,
      current: info.subscriptionId,
    });
  }

  await track(db, info, prev);
  return 'applied';
}

async function track(
  db: Db,
  info: SubscriptionInfo,
  prev: { tier: string; is_trial: boolean; status: string; cancel_at_period_end: boolean } | null,
): Promise<void> {
  const { businessId, tier, cycle } = info.plan!;
  const common = await commonPropsFor(db, businessId);
  const prevTier: PlanId = isPlanId(prev?.tier) ? prev.tier : 'free';

  if (info.status === 'past_due' || info.status === 'unpaid') {
    if (prev?.status !== info.status) await trackServer('payment_failed', businessId, common);
    return;
  }

  // Cancelar se cuenta cuando se pide, no cuando termina el período.
  const cancelled = info.cancelAtPeriodEnd || info.status === 'canceled';
  if (cancelled) {
    if (!prev?.cancel_at_period_end && prevTier !== 'free') {
      await trackServer('subscription_cancelled', businessId, { ...common, plan: prevTier });
    }
    return;
  }

  if (!prev || prev.is_trial || prevTier === 'free') {
    await trackServer('subscription_started', businessId, { ...common, plan: tier, cycle });
  } else if (tier !== prevTier) {
    const event =
      planRank(tier) > planRank(prevTier) ? 'subscription_upgraded' : 'subscription_downgraded';
    await trackServer(event, businessId, { ...common, previous_plan: prevTier, new_plan: tier });
  }
}
