'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import {
  formatPlanPrice,
  PLAN_ORDER,
  PLANS,
  priceFor,
  seatPrice,
  type BillingCycle,
  type PlanId,
} from '@/lib/plans/config';
import { useConfirmCheckout } from '@/components/checkout/useConfirmCheckout';
import { cancelSubscription, startSubscriptionUpgrade } from '@/lib/dashboard/subscription.actions';

type TierCopy = { name: string; tagline: string; features: string[] };

/**
 * Pantalla "Mejora tu plan" (mockup del dashboard): grid de las 4 cards con el
 * plan actual destacado ("Tu plan" + "Plan actual"). Contrata de verdad vía las
 * server actions; los datos (precio/orden/límites) salen de lib/plans/config.ts y
 * el copy (nombre/tagline/features) de i18n — nada hardcodeado.
 */
export function UpgradeView({
  currentTier,
  billingEnabled,
  subscribed,
  checkoutId,
}: {
  currentTier: PlanId;
  billingEnabled: boolean;
  /** Ya paga un plan: elegir otro cambia esa suscripción y cobra la diferencia. */
  subscribed: boolean;
  /** Checkout del que viene volviendo, si acaba de pagar. */
  checkoutId: string | null;
}) {
  const t = useTranslations('dashboard.upgrade');
  const tPlan = useTranslations('dashboard.settings.plan');
  const tPricing = useTranslations('marketing.pricing');
  const { toast } = useToast();
  const router = useRouter();
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState<PlanId | null>(null);

  const copy = tPricing.raw('tiers') as Record<PlanId, TierCopy>;

  const confirming = useConfirmCheckout(checkoutId, () => router.refresh());

  function choose(id: PlanId) {
    if (!billingEnabled) {
      toast(tPlan('billing.unavailable'), 'error');
      return;
    }
    if (
      subscribed &&
      id !== 'free' &&
      !confirm(tPlan('billing.changeConfirm', { plan: tPlan(`names.${id}`) }))
    ) {
      return;
    }
    setTarget(id);
    startTransition(async () => {
      // Free = bajar de plan (cancelar). Pagos = contratar o cambiar.
      if (id === 'free') {
        const res = await cancelSubscription();
        if (res.ok) {
          toast(tPlan('billing.cancelled'));
          router.refresh();
        } else {
          toast(tPlan('billing.error'), 'error');
        }
        setTarget(null);
        return;
      }
      const res = await startSubscriptionUpgrade(id, cycle);
      if (res.ok && res.checkoutUrl) {
        toast(tPlan('billing.redirecting'));
        window.location.href = res.checkoutUrl;
      } else if (res.ok) {
        toast(tPlan('billing.changed'));
        router.refresh();
        setTarget(null);
      } else {
        toast(tPlan('billing.error'), 'error');
        setTarget(null);
      }
    });
  }

  const subtitle =
    currentTier === 'free'
      ? t('subtitleFree')
      : t('subtitle', { plan: tPlan(`names.${currentTier}`) });

  return (
    <div>
      <PageHeader title={t('title')} subtitle={subtitle} />

      {confirming ? (
        <p role="status" className="border-border text-ink mb-8 border-y py-4 text-sm">
          {tPlan('billing.returnPending')}
        </p>
      ) : null}

      {/* Toggle mensual / anual (preserva el plan anual). */}
      <div className="mb-8 flex">
        <div
          className="border-border bg-surface rounded-button inline-flex items-center gap-1 border p-1"
          role="group"
        >
          {(['monthly', 'yearly'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCycle(c)}
              aria-pressed={cycle === c}
              className={cn(
                'rounded-button px-4 py-2 text-sm font-semibold transition-colors',
                cycle === c ? 'bg-ink text-white' : 'text-ink-secondary hover:text-ink',
              )}
            >
              {tPlan(`billing.${c}`)}
              {c === 'yearly' ? (
                <span className="text-accent ml-1.5 text-xs">· {tPlan('billing.yearlyHint')}</span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PLAN_ORDER.map((id) => {
          const plan = PLANS[id];
          const c = copy[id];
          if (!c) return null;
          const isCurrent = id === currentTier;
          const isFree = plan.pricing.monthly === 0;
          const amount = priceFor(id, cycle);

          return (
            <Card
              key={id}
              className={cn(
                'relative flex h-full flex-col p-6',
                isCurrent && 'border-accent border-2',
              )}
            >
              {isCurrent ? (
                <span className="bg-accent absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3.5 py-1 text-xs font-bold whitespace-nowrap text-white">
                  {tPlan('billing.yourPlan')}
                </span>
              ) : null}

              <div className="text-ink text-lg font-bold">{c.name}</div>
              <div className="text-ink-secondary mb-4 text-sm">{c.tagline}</div>

              {/* Moneda y ciclo bajo el monto: en una sola línea
                  desborda la card en el grid de 4 columnas (igual que la landing). */}
              <div className="mb-5">
                <div className="text-ink text-4xl font-extrabold tracking-tight">
                  {formatPlanPrice(amount)}
                </div>
                <div className="text-ink-secondary text-sm">
                  USD
                  {!isFree
                    ? cycle === 'yearly'
                      ? tPlan('billing.perYear')
                      : tPlan('billing.perMonth')
                    : ''}
                </div>
              </div>

              <Button
                variant={isCurrent ? 'secondary' : plan.popular ? 'primary' : 'secondary'}
                className="mb-6 w-full"
                disabled={isCurrent || pending || confirming}
                loading={pending && target === id}
                onClick={() => choose(id)}
              >
                {isCurrent ? tPlan('billing.currentPlan') : tPlan('billing.select')}
              </Button>

              <ul className="flex flex-col gap-2.5">
                {c.features.slice(0, 2).map((feature) => (
                  <li key={feature} className="text-ink flex items-start gap-2.5 text-sm">
                    <Check className="text-accent mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>{feature.replace('{seatPrice}', formatPlanPrice(seatPrice(id)))}</span>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <p className="text-ink-secondary mt-6 text-sm">{tPlan('billing.usdNote')}</p>

      {!billingEnabled ? (
        <p className="text-ink-secondary mt-2 text-sm">{tPlan('billing.unavailable')}</p>
      ) : null}
    </div>
  );
}
