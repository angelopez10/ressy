import { redirect } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { getDashboardContext } from '@/lib/dashboard/context';
import { getSettingsData } from '@/lib/dashboard/settings';
import { getNotifSettings } from '@/lib/dashboard/notifications';
import { SettingsView } from '@/components/dashboard/settings/SettingsView';
import { createClient } from '@/lib/db/server';
import { getPlanUsage, type UsageMetric } from '@/lib/plans/status';
import { canUseFeature } from '@/lib/plans/config';
import { getSubscriptionBilling } from '@/lib/payments';
import { createServiceClient } from '@/lib/db/service';
import { getLocations } from '@/lib/dashboard/locations.actions';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string }>;
};

const TABS = ['business', 'hours', 'policies', 'page', 'notifications', 'plan', 'api'];

export default async function SettingsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { tab } = await searchParams;
  setRequestLocale(locale);

  const ctx = await getDashboardContext();
  if (!ctx) redirect('/onboarding');

  const db = await createClient();
  const [data, notifSettings, usage, sub] = await Promise.all([
    getSettingsData(ctx.business.id),
    getNotifSettings(ctx.business.id),
    getPlanUsage(db, ctx.business.id, ctx.tier, ctx.extraSeats),
    db
      .from('subscriptions')
      .select('cancel_at_period_end, current_period_end, billing_cycle')
      .eq('business_id', ctx.business.id)
      .maybeSingle(),
  ]);

  // API y webhooks: solo Studio. Sin plan no se consulta nada (y los hashes de
  // las claves ni los secrets salen jamás del servidor).
  const canUseApi = canUseFeature(ctx.tier, 'apiWebhooks');
  const svc = createServiceClient();
  const [keyRows, hookRows] = canUseApi
    ? await Promise.all([
        svc
          .from('api_keys')
          .select('id, name, key_prefix, last_used_at, created_at')
          .eq('business_id', ctx.business.id)
          .is('revoked_at', null)
          .order('created_at', { ascending: false }),
        svc
          .from('webhook_endpoints')
          .select('id, url, events, last_error')
          .eq('business_id', ctx.business.id)
          .eq('is_active', true),
      ])
    : [{ data: null }, { data: null }];

  const apiKeys = (keyRows.data ?? []).map((k) => ({
    id: k.id,
    name: k.name,
    prefix: k.key_prefix,
    lastUsedAt: k.last_used_at,
    createdAt: k.created_at,
  }));
  const webhooks = (hookRows.data ?? []).map((w) => ({
    id: w.id,
    url: w.url,
    events: w.events,
    lastError: w.last_error,
  }));

  const locations = canUseFeature(ctx.tier, 'multiLocation')
    ? await getLocations(ctx.business.id)
    : [];

  const planBilling = {
    enabled: getSubscriptionBilling().isConfigured(),
    cancelAtPeriodEnd: sub.data?.cancel_at_period_end ?? false,
    currentPeriodEnd: sub.data?.current_period_end ?? null,
  };

  // A DTO serializable (Infinity → { unlimited: true, limit: null }).
  const toDTO = (m: UsageMetric) => ({
    used: m.used,
    limit: Number.isFinite(m.limit) ? m.limit : null,
    unlimited: !Number.isFinite(m.limit),
  });

  return (
    <SettingsView
      business={{
        id: ctx.business.id,
        name: ctx.business.name,
        category: ctx.business.category,
        timezone: ctx.business.timezone,
        currency: ctx.business.currency,
        accentColor: ctx.business.accentColor,
        logoUrl: ctx.business.logoUrl,
        address: ctx.business.address,
        slug: ctx.business.slug,
        isPublished: ctx.business.isPublished,
      }}
      tier={ctx.tier}
      policies={data.policies}
      hours={data.hours}
      notifSettings={notifSettings}
      planUsage={{
        bookings: toDTO(usage.bookings),
        staff: toDTO(usage.staff),
        whatsapp: toDTO(usage.whatsapp),
      }}
      trial={{ isTrial: ctx.trial.isTrial, daysLeft: ctx.trial.daysLeft }}
      planBilling={planBilling}
      api={{ keys: apiKeys, webhooks }}
      locations={locations}
      seats={{
        extra: ctx.extraSeats,
        cycle: sub.data?.billing_cycle === 'yearly' ? 'yearly' : 'monthly',
      }}
      initialTab={tab && TABS.includes(tab) ? tab : 'business'}
    />
  );
}
