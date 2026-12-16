import { AdminShell } from '@/components/admin/AdminShell';
import { Kpi, Panel, PanelTitle } from '@/components/admin/primitives';
import { requireAdmin } from '@/lib/admin/guard';
import { usd } from '@/lib/admin/format';
import { getOverviewStats } from '@/lib/admin/queries';

/**
 * Ingresos — SEGUNDA PASADA.
 *
 * Se muestra lo que ya es exacto hoy (MRR y cuántos pagan, desde la
 * DB) y se dice sin vueltas qué falta. Preferimos un placeholder honesto a un
 * dashboard con movimientos del período inventados: para dinero, un número
 * aproximado sin aviso es peor que ningún número.
 */
export default async function RevenuePage() {
  const actor = await requireAdmin();
  const stats = await getOverviewStats(actor, '30d');

  return (
    <AdminShell actor={actor} title="Subscriptions and revenue">
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <Kpi label="MRR (USD)" value={usd(stats.mrr.usd)} />
          <Kpi
            label="Paying businesses"
            value={String(stats.mrr.paying)}
            hint={`of ${stats.businesses.total}`}
          />
        </div>

        <Panel>
          <PanelTitle aside="Coming later">What&apos;s missing here</PanelTitle>
          <ul className="text-ink-secondary flex flex-col gap-2.5 px-5 pb-5 text-[13px]">
            <li>
              <strong className="text-ink">Changes over the period</strong> (new, upgrades,
              downgrades, cancellations): needs a history of plan changes. The daily MRR snapshots
              are already building it up, so a few weeks of data will cover this.
            </li>
            <li>
              <strong className="text-ink">Dunning</strong> (who is about to lapse): for now it
              shows as an alert on the Overview and as the &ldquo;Past due&rdquo; filter in
              Businesses. A dedicated view with the payment attempts is still missing.
            </li>
            <li>
              <strong className="text-ink">Paddle reconciliation</strong>: compare Paddle&apos;s
              charges with what this database says. It&apos;s the biggest of the three and needs to
              read the Paddle API.
            </li>
          </ul>
        </Panel>
      </div>
    </AdminShell>
  );
}
