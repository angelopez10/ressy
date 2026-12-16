import { z } from 'zod';
import { createServiceClient } from '@/lib/db/service';
import { authenticateApiRequest, unauthorized } from '@/lib/api/auth';

/**
 * `GET /api/v1/bookings` — reservas del negocio autenticado.
 *
 * Solo LECTURA en este primer corte: la escritura por API tendría que pasar por
 * las mismas RPC que la booking page (cuota de plan, constraint de exclusión,
 * transiciones de estado), y abrirla a medias sería peor que no abrirla.
 *
 * El `business_id` sale SIEMPRE de la API key, nunca de un parámetro: no hay
 * forma de pedir las reservas de otro negocio (CLAUDE.md §3).
 */

const querySchema = z.object({
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  status: z
    .enum([
      'pending_payment',
      'confirmed',
      'rescheduled',
      'completed',
      'cancelled_by_client',
      'cancelled_by_business',
      'no_show',
      'payment_expired',
    ])
    .optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request);
  if (!auth) return unauthorized();

  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries()),
  );
  if (!parsed.success) {
    return Response.json(
      { error: 'invalid_request', message: parsed.error.issues[0]?.message ?? 'Invalid query.' },
      { status: 400 },
    );
  }
  const q = parsed.data;

  const db = createServiceClient();
  let query = db
    .from('bookings')
    .select('id, starts_at, ends_at, status, service_id, staff_member_id, customer_id, price_amount, currency, created_at')
    .eq('business_id', auth.businessId)
    .order('starts_at', { ascending: true })
    .limit(q.limit);

  if (q.from) query = query.gte('starts_at', q.from);
  if (q.to) query = query.lt('starts_at', q.to);
  if (q.status) query = query.eq('status', q.status);

  const { data, error } = await query;
  if (error) {
    console.error('[api:v1] listado de reservas falló', {
      business_id: auth.businessId,
      message: error.message,
    });
    return Response.json({ error: 'internal_error' }, { status: 500 });
  }

  // Sin PII del cliente final en la respuesta: se devuelve el id del customer y,
  // si el negocio lo necesita, lo resuelve con su propio endpoint (§9).
  return Response.json({
    data: (data ?? []).map((b) => ({
      id: b.id,
      startsAt: b.starts_at,
      endsAt: b.ends_at,
      status: b.status,
      serviceId: b.service_id,
      staffMemberId: b.staff_member_id,
      customerId: b.customer_id,
      price: { amount: b.price_amount, currency: b.currency },
      createdAt: b.created_at,
    })),
  });
}
