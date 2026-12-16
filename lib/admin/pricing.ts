/**
 * Tabla de precios (USD al mes) que las RPC de admin reciben como jsonb.
 *
 * Existe para que el MRR se pueda calcular, ORDENAR y SUMAR en SQL sin duplicar
 * los precios en la DB: la fuente de verdad sigue siendo `lib/plans/config.ts`
 * (CLAUDE.md §1 · "nunca hardcodear un precio o límite fuera de la config").
 *
 * Importe MENSUAL: el MRR es una métrica mensual por definición.
 */

import { PLAN_ORDER, priceFor, type PlanId } from '@/lib/plans/config';

export type PriceTable = Record<string, number>;

export function planPriceTable(): PriceTable {
  return Object.fromEntries(
    PLAN_ORDER.filter((id) => id !== 'free').map((id) => [id, priceFor(id, 'monthly')]),
  );
}

/** MRR de un negocio en USD. Espeja la lógica de las RPC, sin otra vuelta a la DB. */
export function mrrFor(tier: PlanId | string, status: string, isTrial: boolean): number {
  if (tier === 'free' || isTrial) return 0;
  if (status !== 'active' && status !== 'past_due') return 0;
  return planPriceTable()[tier] ?? 0;
}
