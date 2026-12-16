'use server';

/**
 * Escrituras de Servicios. El `business_id` SIEMPRE sale del contexto de sesión
 * (nunca del cliente), y la RLS `admins manage services` es la última línea. Los
 * enlaces service_staff los valida además el trigger de tenant de la migración 03.
 * Desactivar ≠ borrar: las reservas que referencian el servicio se conservan.
 */

import { z } from 'zod';
import { createClient } from '@/lib/db/server';
import { getWritableDashboardContext } from './context';
import { getLimit } from '@/lib/plans/config';
import { trackServer } from '@/lib/analytics/server';

const serviceInput = z.object({
  id: z.guid().optional(),
  name: z.string().trim().min(1, 'nameRequired').max(120),
  description: z.string().trim().max(500).optional(),
  durationMin: z.coerce.number().int().min(5, 'durationRequired').max(600),
  priceAmount: z.coerce.number().int().min(0, 'priceInvalid'),
  bufferBeforeMin: z.coerce.number().int().min(0).max(240).default(0),
  bufferAfterMin: z.coerce.number().int().min(0).max(240).default(0),
  isActive: z.boolean().default(true),
  staffIds: z.array(z.guid()).default([]),
});

export type ServiceActionResult = { ok: true; id: string } | { ok: false; error: string };

async function requireAdmin() {
  // Escritura ⇒ contexto escribible: bloquea la impersonación de soporte.
  const ctx = await getWritableDashboardContext();
  if (!ctx || (ctx.role !== 'owner' && ctx.role !== 'admin')) return null;
  return ctx;
}

/**
 * El trigger `services_plan_limit` (migración 20260803) es la AUTORIDAD del tope
 * de servicios activos: cubre crear, editar con is_active y reactivar un oculto.
 * El chequeo en TS de más abajo solo se adelanta para dar un mensaje mejor; este
 * mapeo es el que garantiza que ningún camino escriba de más.
 */
function mapDbError(message: string | undefined): string {
  return message === 'service_limit_reached' ? 'planLimitServices' : 'generic';
}

/** Reemplaza los enlaces service_staff de un servicio por la lista dada. */
async function syncServiceStaff(
  db: Awaited<ReturnType<typeof createClient>>,
  businessId: string,
  serviceId: string,
  staffIds: string[],
) {
  await db.from('service_staff').delete().eq('service_id', serviceId);
  if (staffIds.length > 0) {
    await db
      .from('service_staff')
      .insert(
        staffIds.map((sid) => ({
          business_id: businessId,
          service_id: serviceId,
          staff_member_id: sid,
        })),
      );
  }
}

export async function saveService(raw: unknown): Promise<ServiceActionResult> {
  const ctx = await requireAdmin();
  if (!ctx) return { ok: false, error: 'notAuthorized' };
  const parsed = serviceInput.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'generic' };
  }
  const input = parsed.data;

  const db = await createClient();

  const row = {
    business_id: ctx.business.id,
    name: input.name,
    description: input.description || null,
    duration_min: input.durationMin,
    price_amount: input.priceAmount,
    buffer_before_min: input.bufferBeforeMin,
    buffer_after_min: input.bufferAfterMin,
    is_active: input.isActive,
  };

  if (input.id) {
    const { error } = await db
      .from('services')
      .update(row)
      .eq('id', input.id)
      .eq('business_id', ctx.business.id);
    if (error) return { ok: false, error: mapDbError(error.message) };
    await syncServiceStaff(db, ctx.business.id, input.id, input.staffIds);
    return { ok: true, id: input.id };
  }

  // Aviso temprano del tope (Free = 3 activos). La autoridad es el trigger
  // `services_plan_limit`; esto solo evita abrir el formulario en falso. Un
  // servicio creado OCULTO no consume cupo, así que no se chequea.
  const limit = getLimit(ctx.tier, 'services');
  if (input.isActive && Number.isFinite(limit)) {
    const { count } = await db
      .from('services')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', ctx.business.id)
      .eq('is_active', true);
    if ((count ?? 0) >= limit) {
      await trackServer('plan_limit_reached', ctx.business.id, {
        plan: ctx.tier,
        limit: 'services',
      });
      return { ok: false, error: 'planLimitServices' };
    }
  }

  // Nuevo: sort_order al final.
  const { data: maxRow } = await db
    .from('services')
    .select('sort_order')
    .eq('business_id', ctx.business.id)
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();
  const sortOrder = (maxRow?.sort_order ?? 0) + 1;

  const { data, error } = await db
    .from('services')
    .insert({ ...row, sort_order: sortOrder })
    .select('id')
    .single();
  if (error || !data) return { ok: false, error: mapDbError(error?.message) };
  await syncServiceStaff(db, ctx.business.id, data.id, input.staffIds);
  return { ok: true, id: data.id };
}

export async function setServiceActive(id: string, active: boolean): Promise<ServiceActionResult> {
  const ctx = await requireAdmin();
  if (!ctx) return { ok: false, error: 'notAuthorized' };
  const db = await createClient();
  // Reactivar cuenta contra el tope del plan igual que crear: el trigger de la DB
  // lo rechaza si el negocio ya está en su límite de servicios activos.
  const { error } = await db
    .from('services')
    .update({ is_active: active })
    .eq('id', z.guid().parse(id))
    .eq('business_id', ctx.business.id);
  if (error) {
    if (error.message === 'service_limit_reached') {
      await trackServer('plan_limit_reached', ctx.business.id, {
        plan: ctx.tier,
        limit: 'services',
      });
    }
    return { ok: false, error: mapDbError(error.message) };
  }
  return { ok: true, id };
}

export async function reorderServices(orderedIds: string[]): Promise<ServiceActionResult> {
  const ctx = await requireAdmin();
  if (!ctx) return { ok: false, error: 'notAuthorized' };
  const ids = z.array(z.guid()).parse(orderedIds);
  const db = await createClient();
  // sort_order = índice+1. Updates secuenciales (listas de servicios son cortas).
  await Promise.all(
    ids.map((id, i) =>
      db
        .from('services')
        .update({ sort_order: i + 1 })
        .eq('id', id)
        .eq('business_id', ctx.business.id),
    ),
  );
  return { ok: true, id: ids[0] ?? '' };
}
