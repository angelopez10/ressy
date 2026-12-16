'use client';

import { useTranslations } from 'next-intl';
import { Lock } from 'lucide-react';
import { Link } from '@/lib/i18n/navigation';
import { planForFeature, type PlanFeatures } from '@/lib/plans/config';

/**
 * Nota inline de "esto es de un plan superior", para campos que se muestran
 * bloqueados en vez de desaparecer (así el negocio ve que la feature existe).
 *
 * El plan destino se DERIVA de la config con `planForFeature`, nunca se escribe
 * en el copy: si mañana una feature cambia de plan, el mensaje se corrige solo.
 */
export function PlanFeatureHint({ feature }: { feature: keyof PlanFeatures }) {
  const t = useTranslations('dashboard.planLimit');
  const tNames = useTranslations('dashboard.settings.plan.names');

  const plan = planForFeature(feature);
  if (!plan) return null;

  return (
    <span className="text-ink-tertiary flex items-center gap-1.5 text-xs">
      <Lock className="size-3.5 shrink-0" aria-hidden="true" />
      {t('featureFrom', { plan: tNames(plan) })}{' '}
      <Link href="/dashboard/settings?tab=plan" className="text-accent font-semibold hover:underline">
        {t('seePlans')}
      </Link>
    </span>
  );
}
