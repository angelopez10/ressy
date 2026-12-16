'use server';

/**
 * Sucursales (multi-sucursal, feature de Studio). El gate real vive en el
 * trigger `locations_plan` de la DB: acá se valida antes solo para devolver un
 * error de dominio en vez de un fallo de Postgres.
 *
 * Desactivar ≠ borrar: una sucursal con historial de reservas se oculta, no se
 * elimina — mismo criterio que servicios y staff.
 */

import { z } from 'zod';
import { createClient } from '@/lib/db/server';
import { canUseFeature } from '@/lib/plans/config';
import { getWritableDashboardContext } from './context';

export type LocationResult = { ok: true; id?: string } | { ok: false; error: string };

export interface LocationRow {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  isActive: boolean;
  staffCount: number;
}

const locationInput = z.object({
  id: z.guid().optional(),
  name: z.string().trim().min(1, 'nameRequired').max(80),
  address: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
});

async function requireAdmin() {
  const ctx = await getWritableDashboardContext();
  if (!ctx || (ctx.role !== 'owner' && ctx.role !== 'admin')) return null;
  return ctx;
}

export async function getLocations(businessId: string): Promise<LocationRow[]> {
  const db = await createClient();
  const [{ data: rows }, { data: staff }] = await Promise.all([
    db
      .from('locations')
      .select('id, name, address, phone, is_active')
      .eq('business_id', businessId)
      .order('sort_order', { ascending: true }),
    db.from('staff_members').select('location_id').eq('business_id', businessId).eq('is_active', true),
  ]);

  const counts = new Map<string, number>();
  for (const s of staff ?? []) {
    if (s.location_id) counts.set(s.location_id, (counts.get(s.location_id) ?? 0) + 1);
  }

  return (rows ?? []).map((l) => ({
    id: l.id,
    name: l.name,
    address: l.address,
    phone: l.phone,
    isActive: l.is_active,
    staffCount: counts.get(l.id) ?? 0,
  }));
}

export async function saveLocation(raw: unknown): Promise<LocationResult> {
  const ctx = await requireAdmin();
  if (!ctx) return { ok: false, error: 'notAuthorized' };
  if (!canUseFeature(ctx.tier, 'multiLocation')) return { ok: false, error: 'locationPlan' };

  const parsed = locationInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'generic' };
  const input = parsed.data;

  const db = await createClient();
  const row = {
    name: input.name,
    address: input.address || null,
    phone: input.phone || null,
  };

  if (input.id) {
    const { error } = await db
      .from('locations')
      .update(row)
      .eq('id', input.id)
      .eq('business_id', ctx.business.id);
    return error ? { ok: false, error: 'generic' } : { ok: true, id: input.id };
  }

  const { data: last } = await db
    .from('locations')
    .select('sort_order')
    .eq('business_id', ctx.business.id)
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await db
    .from('locations')
    .insert({ ...row, business_id: ctx.business.id, sort_order: (last?.sort_order ?? 0) + 1 })
    .select('id')
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message === 'multi_location_plan_required' ? 'locationPlan' : 'generic',
    };
  }
  return { ok: true, id: data.id };
}

/** Baja lógica: el staff asignado queda sin sede (sede principal), no huérfano. */
export async function setLocationActive(id: string, active: boolean): Promise<LocationResult> {
  const ctx = await requireAdmin();
  if (!ctx) return { ok: false, error: 'notAuthorized' };

  const parsed = z.guid().safeParse(id);
  if (!parsed.success) return { ok: false, error: 'generic' };

  const db = await createClient();
  const { error } = await db
    .from('locations')
    .update({ is_active: active })
    .eq('id', parsed.data)
    .eq('business_id', ctx.business.id);
  return error ? { ok: false, error: 'generic' } : { ok: true, id: parsed.data };
}
