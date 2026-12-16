'use client';

import { useTranslations } from 'next-intl';
import { Zap } from 'lucide-react';
import { Link } from '@/lib/i18n/navigation';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { planForLimit, type PlanLimits } from '@/lib/plans/config';

/**
 * Banner de "topaste tu plan" compartido por Equipo y Servicios.
 *
 * Existe para cumplir la regla de que un límite NUNCA dice solo "no puedes":
 * el plan que lo resuelve se DERIVA de la config con `planForLimit` en vez de
 * escribirse a mano en el copy. Así, si mañana Team sube de 5 a 8 profesionales,
 * el mensaje sigue apuntando al plan correcto sin tocar los mensajes.
 */
export function PlanLimitBanner({
  limitKey,
  used,
  limit,
}: {
  limitKey: keyof PlanLimits;
  used: number;
  limit: number;
}) {
  const t = useTranslations('dashboard.planLimit');
  const tNames = useTranslations('dashboard.settings.plan.names');

  // El plan más barato que alcanza para UNO más del uso actual.
  const next = planForLimit(limitKey, used + 1);

  return (
    <Card className="border-accent/40 bg-accent-soft mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
      <span className="text-ink flex items-center gap-2 text-sm font-medium">
        <Zap className="text-accent size-4 shrink-0" aria-hidden="true" />
        {next ? t('reachedWithPlan', { limit, plan: tNames(next) }) : t('reached', { limit })}
      </span>
      <Button size="sm" variant="secondary" asChild>
        <Link href="/dashboard/settings?tab=plan">
          {next ? t('upgradeTo', { plan: tNames(next) }) : t('upgrade')}
        </Link>
      </Button>
    </Card>
  );
}
