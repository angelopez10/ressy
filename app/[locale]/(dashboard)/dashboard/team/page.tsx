import { redirect } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { getDashboardContext } from '@/lib/dashboard/context';
import { getTeam, getServiceOptions, getStaffSchedules } from '@/lib/dashboard/team';
import { TeamView } from '@/components/dashboard/team/TeamView';
import { canUseFeature, staffLimitWithSeats } from '@/lib/plans/config';
import { createServiceClient } from '@/lib/db/service';
import { isGoogleCalendarConfigured } from '@/lib/calendar/env';
import { getLocations } from '@/lib/dashboard/locations.actions';
import type { GoogleStatus } from '@/components/dashboard/team/GoogleCalendarButton';

type Props = { params: Promise<{ locale: string }> };

export default async function TeamPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const ctx = await getDashboardContext();
  if (!ctx) redirect('/onboarding');

  // Google Calendar es feature de Solo+; sin plan (o sin provider configurado)
  // ni siquiera se consulta el estado de las conexiones.
  const canUseGoogle = canUseFeature(ctx.tier, 'googleCalendar') && isGoogleCalendarConfigured();

  const [team, services, schedules, locations, googleRows] = await Promise.all([
    getTeam(ctx.business.id),
    getServiceOptions(ctx.business.id),
    getStaffSchedules(ctx.business.id),
    // Sin multi-sucursal en el plan no hay selector: no se consulta.
    canUseFeature(ctx.tier, 'multiLocation') ? getLocations(ctx.business.id) : Promise.resolve([]),
    canUseGoogle
      ? createServiceClient()
          .from('google_calendar_accounts')
          .select('staff_member_id, status, email')
          .eq('business_id', ctx.business.id)
      : Promise.resolve({ data: null }),
  ]);

  // Solo el estado y el email de la cuenta: los tokens nunca salen de su capa.
  const googleByStaff: Record<string, { status: GoogleStatus; email: string | null }> = {};
  for (const row of googleRows.data ?? []) {
    if (row.status === 'disconnected') continue;
    googleByStaff[row.staff_member_id] = {
      status: row.status === 'connected' ? 'connected' : 'error',
      email: row.email,
    };
  }

  return (
    <TeamView
      team={team}
      services={services}
      schedules={schedules}
      used={team.length}
      limit={staffLimitWithSeats(ctx.tier, ctx.extraSeats)}
      canUsePermissions={canUseFeature(ctx.tier, 'staffPermissions')}
      canUseGoogle={canUseGoogle}
      googleByStaff={googleByStaff}
      locations={locations.filter((l) => l.isActive).map((l) => ({ id: l.id, name: l.name }))}
      locale={locale}
    />
  );
}
