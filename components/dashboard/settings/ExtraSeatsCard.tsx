'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { Minus, Plus, UserPlus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { setExtraSeats } from '@/lib/dashboard/subscription.actions';
import {
  formatPlanPrice,
  getLimit,
  priceWithSeats,
  seatPrice,
  staffLimitWithSeats,
  type BillingCycle,
  type PlanId,
} from '@/lib/plans/config';

/**
 * Asientos extra (solo planes que los admiten — hoy Studio). Cumple el bullet
 * "Hasta 15 profesionales (+$3 c/u extra)" de la landing.
 *
 * Precios y tope base salen de la config; el total que se muestra es EXACTAMENTE
 * el que la server action manda a cobrar (`priceWithSeats`), para que nadie vea
 * un número distinto del que se le cobra.
 */
export function ExtraSeatsCard({
  tier,
  cycle,
  initialSeats,
  staffUsed,
}: {
  tier: PlanId;
  cycle: BillingCycle;
  initialSeats: number;
  /** Profesionales activos: no se puede bajar el cupo por debajo de esto. */
  staffUsed: number;
}) {
  const t = useTranslations('dashboard.settings.plan.seats');
  const { toast } = useToast();
  const [seats, setSeats] = useState(initialSeats);
  const [saving, startSave] = useTransition();

  const base = getLimit(tier, 'staff');
  // No se puede dejar menos cupo del que ya se está usando: sería cobrar de menos
  // por gente que sigue trabajando (la DB lo rechaza igual).
  const minSeats = Math.max(0, staffUsed - base);
  const unit = seatPrice(tier, cycle);
  const total = priceWithSeats(tier, cycle, seats);
  const dirty = seats !== initialSeats;

  function save() {
    startSave(async () => {
      const res = await setExtraSeats(seats);
      if (res.ok) toast(t('saved'));
      else {
        setSeats(initialSeats);
        toast(t(res.error === 'seatsBelowUsage' ? 'belowUsage' : 'error'), 'error');
      }
    });
  }

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex items-start gap-3">
        <UserPlus className="text-accent mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div>
          <div className="text-ink font-semibold">{t('title')}</div>
          <p className="text-ink-secondary text-sm">
            {t(cycle === 'yearly' ? 'subtitleYearly' : 'subtitle', {
              base,
              price: formatPlanPrice(unit),
            })}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSeats((s) => Math.max(minSeats, s - 1))}
            disabled={seats <= minSeats || saving}
            aria-label={t('remove')}
            className="border-border text-ink-secondary hover:text-ink flex size-9 items-center justify-center rounded-full border disabled:opacity-30"
          >
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <span className="text-ink min-w-16 text-center text-2xl font-bold tabular-nums">
            {seats}
          </span>
          <button
            type="button"
            onClick={() => setSeats((s) => s + 1)}
            disabled={saving}
            aria-label={t('add')}
            className="border-border text-ink-secondary hover:text-ink flex size-9 items-center justify-center rounded-full border disabled:opacity-30"
          >
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="text-right">
          <div className="text-ink-secondary text-xs">
            {t('capacity', { total: staffLimitWithSeats(tier, seats) })}
          </div>
          <div className="text-ink font-semibold">
            {t(cycle === 'yearly' ? 'totalYearly' : 'totalMonthly', {
              amount: formatPlanPrice(total),
            })}
          </div>
        </div>
      </div>

      {dirty && (
        <div className="flex items-center gap-3">
          <Button size="sm" onClick={save} loading={saving}>
            {t('save')}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setSeats(initialSeats)}
            disabled={saving}
          >
            {t('cancel')}
          </Button>
          <span className="text-ink-tertiary text-xs">{t('nextCycleNote')}</span>
        </div>
      )}
    </Card>
  );
}
