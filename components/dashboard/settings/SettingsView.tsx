'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/Toast';
import { Tabs } from '@/components/ui/Tabs';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { WeeklyHoursEditor, type DayHours } from '@/components/dashboard/WeeklyHoursEditor';
import { saveBusinessHours } from '@/lib/dashboard/hours.actions';
import { canUseFeature, type BillingCycle } from '@/lib/plans/config';
import type { PoliciesData } from '@/lib/dashboard/settings';
import type { Enums } from '@/lib/db/types';
import type { NotifSettingsDTO } from '@/lib/dashboard/notifications';
import { BusinessTab } from './BusinessTab';
import { PoliciesTab } from './PoliciesTab';
import { PageTab } from './PageTab';
import { PlanTab, type UsageDTO as PlanUsageDTO, type PlanBillingDTO } from './PlanTab';
import { NotificationsTab } from './NotificationsTab';
import { ApiTab, type ApiKeyRow, type WebhookRow } from './ApiTab';
import { LocationsCard } from './LocationsCard';
import type { LocationRow } from '@/lib/dashboard/locations.actions';

export interface SettingsBusiness {
  id: string;
  name: string;
  category: string | null;
  timezone: string;
  currency: string;
  accentColor: string | null;
  logoUrl: string | null;
  address: string | null;
  slug: string;
  isPublished: boolean;
}

export function SettingsView({
  business,
  tier,
  policies,
  hours,
  notifSettings,
  planUsage,
  trial,
  planBilling,
  seats,
  api,
  locations,
  initialTab,
}: {
  business: SettingsBusiness;
  tier: Enums<'subscription_tier'>;
  policies: PoliciesData;
  hours: DayHours[];
  notifSettings: NotifSettingsDTO;
  planUsage: { bookings: PlanUsageDTO; staff: PlanUsageDTO; whatsapp: PlanUsageDTO };
  trial: { isTrial: boolean; daysLeft: number };
  planBilling: PlanBillingDTO;
  seats: { extra: number; cycle: BillingCycle };
  api: { keys: ApiKeyRow[]; webhooks: WebhookRow[] };
  locations: LocationRow[];
  initialTab: string;
}) {
  const t = useTranslations('dashboard.settings');
  const { toast } = useToast();
  const [tab, setTab] = useState(initialTab);

  const tabs = (
    ['business', 'hours', 'policies', 'page', 'notifications', 'plan', 'api'] as const
  ).map((id) => ({
    id,
    label: t(`tabs.${id}`),
  }));

  async function onSaveHours(days: DayHours[]): Promise<boolean> {
    const res = await saveBusinessHours(days);
    if (res.ok) toast(t('toast.saved'));
    else toast(t('errors.generic'), 'error');
    return res.ok;
  }

  return (
    <div>
      <PageHeader title={t('title')} />
      <Tabs tabs={tabs} value={tab} onChange={setTab} className="mb-6" />

      <div className="max-w-2xl">
        {tab === 'business' && (
          <div className="flex flex-col gap-5">
            <BusinessTab business={business} />
            <LocationsCard locations={locations} canUse={canUseFeature(tier, 'multiLocation')} />
          </div>
        )}
        {tab === 'hours' && (
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="text-ink text-base font-semibold">{t('hours.title')}</h2>
              <p className="text-ink-secondary text-sm">{t('hours.subtitle')}</p>
            </div>
            <WeeklyHoursEditor initial={hours} onSave={onSaveHours} />
          </div>
        )}
        {tab === 'policies' && <PoliciesTab policies={policies} />}
        {tab === 'page' && <PageTab business={business} />}
        {tab === 'notifications' && <NotificationsTab settings={notifSettings} tier={tier} />}
        {tab === 'plan' && (
          <PlanTab
            tier={tier}
            trial={trial}
            bookings={planUsage.bookings}
            staff={planUsage.staff}
            whatsapp={planUsage.whatsapp}
            billing={planBilling}
            seats={seats}
          />
        )}
        {tab === 'api' && (
          <ApiTab
            canUse={canUseFeature(tier, 'apiWebhooks')}
            keys={api.keys}
            webhooks={api.webhooks}
          />
        )}
      </div>
    </div>
  );
}
