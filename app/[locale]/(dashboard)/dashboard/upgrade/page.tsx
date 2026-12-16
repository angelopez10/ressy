import { redirect } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { getDashboardContext } from '@/lib/dashboard/context';
import { createServiceClient } from '@/lib/db/service';
import { getSubscriptionBilling } from '@/lib/payments';
import { UpgradeView } from '@/components/dashboard/upgrade/UpgradeView';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ checkout?: string }>;
};

/**
 * Pantalla "Mejora tu plan" (mockup del dashboard). El cambio real lo maneja
 * <UpgradeView> vía las server actions; acá solo se resuelve el contexto y si ya
 * hay una suscripción en curso (elegir otro plan la modifica, sin checkout).
 */
export default async function UpgradePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { checkout } = await searchParams;
  setRequestLocale(locale);

  const ctx = await getDashboardContext();
  if (!ctx) redirect('/onboarding');

  const db = createServiceClient();
  const { data: sub } = await db
    .from('subscriptions')
    .select('status, paddle_subscription_id')
    .eq('business_id', ctx.business.id)
    .maybeSingle();

  return (
    <UpgradeView
      currentTier={ctx.tier}
      billingEnabled={getSubscriptionBilling().isConfigured()}
      subscribed={Boolean(sub?.paddle_subscription_id) && sub?.status !== 'unpaid'}
      checkoutId={checkout ?? null}
    />
  );
}
