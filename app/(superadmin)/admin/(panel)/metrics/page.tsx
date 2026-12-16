import { AdminShell } from '@/components/admin/AdminShell';
import { FunnelBar, Panel, PanelTitle } from '@/components/admin/primitives';
import { requireAdmin } from '@/lib/admin/guard';
import { getOverviewStats } from '@/lib/admin/queries';

/**
 * Métricas de producto — SEGUNDA PASADA.
 *
 * La división es la del CLAUDE.md: lo que la DB sabe con certeza sale de la DB;
 * lo que solo se ve en el navegador (dónde abandona la gente dentro de la
 * booking page) sale de PostHog. Reconstruir los embudos de PostHog acá sería
 * duplicar una herramienta que ya hace eso mejor: la idea es enlazar/embeber.
 */
export default async function MetricsPage() {
  const actor = await requireAdmin();
  const stats = await getOverviewStats(actor, '90d');
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.posthog.com';

  return (
    <AdminShell actor={actor} title="Product metrics">
      <div className="flex flex-col gap-4">
        <Panel>
          <PanelTitle aside="From the database · exact">Activation funnel (90 days)</PanelTitle>
          <div className="flex flex-col gap-3.5 px-5 pb-5">
            <FunnelBar
              label="Signups"
              n={stats.funnel.signups}
              total={stats.funnel.signups}
              color="var(--color-accent)"
            />
            <FunnelBar
              label="Onboarding completed"
              n={stats.funnel.onboarded}
              total={stats.funnel.signups}
              color="#3B8F86"
            />
            <FunnelBar
              label="First booking"
              n={stats.funnel.firstBooking}
              total={stats.funnel.signups}
              color="#5BA69E"
            />
          </div>
        </Panel>

        <Panel>
          <PanelTitle aside="Coming later">What lives in PostHog</PanelTitle>
          <div className="px-5 pb-5">
            <p className="text-ink-secondary text-[13px]">
              These metrics depend on browser events this database can&apos;t see. The events are
              already being sent; the views still need to be built:
            </p>
            <ul className="text-ink-secondary mt-3 flex list-disc flex-col gap-1.5 pl-5 text-[13px]">
              <li>Onboarding funnel (steps 1 to 5)</li>
              <li>Booking page funnel: viewed → picked a service → picked a time → confirmed</li>
              <li>Cohort retention</li>
            </ul>
            <a
              href={host}
              target="_blank"
              rel="noreferrer"
              className="text-accent mt-4 inline-block text-[13px] font-semibold"
            >
              Open PostHog →
            </a>
            <p className="text-ink-tertiary mt-4 text-[11px]">
              The admin panel sends no events to PostHog, so the Ressy team&apos;s activity never
              mixes with the businesses&apos; and no personal data moves anywhere new.
            </p>
          </div>
        </Panel>
      </div>
    </AdminShell>
  );
}
