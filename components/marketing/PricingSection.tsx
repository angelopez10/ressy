'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/lib/i18n/navigation';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { cn } from '@/lib/utils';
import {
  formatPlanPrice,
  PLAN_ORDER,
  PLANS,
  priceFor,
  seatPrice,
  type PlanId,
} from '@/lib/plans/config';
import { RollingPrice } from './RollingPrice';
import { SectionHeading } from './SectionHeading';

/**
 * Planes. Precios, orden y plan destacado salen de lib/plans/config.ts
 * (fuente de verdad única); el copy (nombre, tagline, bullets) sale de i18n.
 */
type TierCopy = { name: string; tagline: string; features: string[] };

export function PricingSection() {
  const t = useTranslations('marketing.pricing');
  const [yearly, setYearly] = useState(false);
  const copy = t.raw('tiers') as Record<PlanId, TierCopy>;

  const formatPrice = (amount: number) => formatPlanPrice(amount);

  /**
   * El precio del asiento extra vive en la config, no en el copy: el bullet trae
   * `{seatPrice}` y se resuelve acá.
   */
  const fillTokens = (id: PlanId, feature: string) =>
    feature.replace('{seatPrice}', formatPrice(seatPrice(id)));

  return (
    <section id="pricing" className="bg-surface-alt scroll-mt-16 py-20 sm:py-28">
      <div className="container-page">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <SectionHeading title={t('title')} />
            <p className="text-ink-secondary mt-4">{t('trial')}</p>
          </div>
          <Segmented
            label={t('title')}
            value={yearly ? 'yearly' : 'monthly'}
            onChange={(cycle) => setYearly(cycle === 'yearly')}
            options={[
              { value: 'monthly', label: t('monthly') },
              { value: 'yearly', label: t('yearly') },
            ]}
            className="bg-border self-start sm:self-auto"
          />
        </div>

        {/* Un solo panel dividido, no cuatro cards: los planes se comparan entre sí. */}
        <div className="border-border bg-border rounded-card mt-10 grid gap-px overflow-hidden border sm:mt-12 sm:grid-cols-2 lg:grid-cols-4">
          {PLAN_ORDER.map((id) => {
            const plan = PLANS[id];
            const c = copy[id];
            if (!c) return null;
            const isFree = plan.pricing.monthly === 0;
            return (
              // Los divisores son el `gap-px` del grid dejando ver su fondo: valen
              // igual en 1, 2 o 4 columnas. Por eso cada celda es opaca.
              <div
                key={id}
                className={cn(
                  'flex flex-col p-6',
                  plan.popular ? 'bg-accent-hover text-accent-foreground' : 'bg-surface text-ink',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold tracking-tight">{c.name}</h3>
                  {plan.popular ? (
                    <span className="text-[13px] font-semibold">{t('popular')}</span>
                  ) : null}
                </div>
                <p className={cn('text-sm', !plan.popular && 'text-ink-secondary')}>{c.tagline}</p>

                {/* Moneda y ciclo van bajo el monto: en una sola línea
                    desborda la columna en el grid de 4. */}
                <p className="mt-6">
                  <span className="block text-4xl font-semibold tracking-tight">
                    <RollingPrice
                      value={priceFor(id, yearly ? 'yearly' : 'monthly')}
                      format={formatPrice}
                    />
                  </span>
                  <span className={cn('mt-1 block text-sm', !plan.popular && 'text-ink-secondary')}>
                    USD
                    {!isFree ? (yearly ? t('perYear') : t('perMonth')) : ''}
                  </span>
                </p>

                <Button
                  variant="secondary"
                  className={cn(
                    'mt-6 w-full',
                    plan.popular && 'text-accent-hover border-transparent',
                  )}
                  asChild
                >
                  <Link href="/onboarding">{t('cta')}</Link>
                </Button>

                <ul className="mt-6 flex flex-col gap-2.5 text-[15px] leading-snug">
                  {c.features.map((feature) => (
                    <li key={feature}>{fillTokens(id, feature)}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
