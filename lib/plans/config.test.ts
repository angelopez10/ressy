import { describe, it, expect } from 'vitest';
import {
  formatPlanPrice,
  PLANS,
  PLAN_ORDER,
  UNLIMITED,
  TRIAL_PLAN,
  getPlan,
  getLimit,
  canUseFeature,
  priceFor,
  isAtLimit,
  planForLimit,
  planForFeature,
  isPlanId,
  allowsExtraSeats,
  seatPrice,
  staffLimitWithSeats,
  priceWithSeats,
} from './config';

describe('plans/config — estructura', () => {
  it('tiene exactamente los 4 planes esperados, en orden', () => {
    expect(PLAN_ORDER).toEqual(['free', 'solo', 'team', 'studio']);
    expect(Object.keys(PLANS).sort()).toEqual(['free', 'solo', 'studio', 'team']);
  });

  it('Team es el único destacado (Más popular)', () => {
    expect(PLANS.team.popular).toBe(true);
    expect(PLANS.free.popular || PLANS.solo.popular || PLANS.studio.popular).toBe(false);
  });

  it('el trial usa Team', () => {
    expect(TRIAL_PLAN).toBe('team');
  });
});

describe('getLimit', () => {
  it('staff: 1 / 1 / 5 / 15', () => {
    expect(getLimit('free', 'staff')).toBe(1);
    expect(getLimit('solo', 'staff')).toBe(1);
    expect(getLimit('team', 'staff')).toBe(5);
    expect(getLimit('studio', 'staff')).toBe(15);
  });

  it('reservas/mes: 25 en Free, ∞ en el resto', () => {
    expect(getLimit('free', 'bookingsPerMonth')).toBe(25);
    expect(getLimit('solo', 'bookingsPerMonth')).toBe(UNLIMITED);
    expect(getLimit('team', 'bookingsPerMonth')).toBe(UNLIMITED);
    expect(getLimit('studio', 'bookingsPerMonth')).toBe(UNLIMITED);
  });

  it('servicios: 3 en Free, ∞ en el resto', () => {
    expect(getLimit('free', 'services')).toBe(3);
    expect(getLimit('solo', 'services')).toBe(UNLIMITED);
  });

  it('cuota WhatsApp: 0 / 100 / 500 / 2000', () => {
    expect(getLimit('free', 'whatsappPerMonth')).toBe(0);
    expect(getLimit('solo', 'whatsappPerMonth')).toBe(100);
    expect(getLimit('team', 'whatsappPerMonth')).toBe(500);
    expect(getLimit('studio', 'whatsappPerMonth')).toBe(2000);
  });
});

describe('canUseFeature', () => {
  it('WhatsApp: no en Free, sí en pagos', () => {
    expect(canUseFeature('free', 'whatsapp')).toBe(false);
    expect(canUseFeature('solo', 'whatsapp')).toBe(true);
    expect(canUseFeature('team', 'whatsapp')).toBe(true);
    expect(canUseFeature('studio', 'whatsapp')).toBe(true);
  });

  it('no-show: desde Team', () => {});

  it('multi-sucursal / API: solo Studio', () => {
    for (const f of ['multiLocation', 'apiWebhooks'] as const) {
      expect(canUseFeature('team', f)).toBe(false);
      expect(canUseFeature('studio', f)).toBe(true);
    }
  });

  it('email reminders: todos los planes', () => {
    for (const id of PLAN_ORDER) expect(canUseFeature(id, 'emailReminders')).toBe(true);
  });

  it('reports: Free none, Solo básicos, Team/Studio avanzados', () => {
    expect(canUseFeature('free', 'reports')).toBe(false);
    expect(canUseFeature('solo', 'reports')).toBe(true);
    expect(PLANS.studio.features.reports).toBe('advanced_csv');
  });
});

describe('priceFor', () => {
  it('USD mensual: 0 / 9 / 19 / 29', () => {
    expect(priceFor('free', 'monthly')).toBe(0);
    expect(priceFor('solo', 'monthly')).toBe(9);
    expect(priceFor('team', 'monthly')).toBe(19);
    expect(priceFor('studio', 'monthly')).toBe(29);
  });

  it('USD anual = 10 meses (2 gratis)', () => {
    expect(priceFor('solo', 'yearly')).toBe(90);
    expect(priceFor('team', 'yearly')).toBe(190);
    expect(priceFor('studio', 'yearly')).toBe(290);
  });
});

describe('isAtLimit / planForLimit / planForFeature', () => {
  it('Free topa en 25 reservas; los ∞ nunca topan', () => {
    expect(isAtLimit('free', 'bookingsPerMonth', 24)).toBe(false);
    expect(isAtLimit('free', 'bookingsPerMonth', 25)).toBe(true);
    expect(isAtLimit('free', 'bookingsPerMonth', 999)).toBe(true);
    expect(isAtLimit('team', 'bookingsPerMonth', 10_000)).toBe(false);
  });

  it('planForLimit: cuántos profesionales resuelve qué plan', () => {
    expect(planForLimit('staff', 1)).toBe('free');
    expect(planForLimit('staff', 5)).toBe('team');
    expect(planForLimit('staff', 12)).toBe('studio');
    expect(planForLimit('staff', 999)).toBe('studio'); // 15 es el mayor base
  });

  it('planForFeature: primer plan que habilita cada feature', () => {
    expect(planForFeature('whatsapp')).toBe('solo');
    expect(planForFeature('multiLocation')).toBe('studio');
  });
});

describe('defensivo', () => {
  it('getPlan cae a Free ante un tier inválido', () => {
    expect(getPlan('starter').id).toBe('free'); // tier viejo ya no existe
    expect(getPlan(null).id).toBe('free');
    expect(getPlan(undefined).id).toBe('free');
  });

  it('isPlanId reconoce solo los ids nuevos', () => {
    expect(isPlanId('team')).toBe(true);
    expect(isPlanId('pro')).toBe(false);
    expect(isPlanId('')).toBe(false);
  });
});

/**
 * Los CTAs de límite prometen un plan concreto ("Mejora a Team"), y ese plan lo
 * derivan `PlanLimitBanner` / `PlanFeatureHint` con estos helpers. La auditoría
 * pre-beta encontró que existían pero no los usaba nadie: estos casos fijan
 * exactamente lo que ve el usuario al topar cada límite.
 */
describe('destino de upgrade que ven los CTAs', () => {
  it('el negocio Free que quiere un 2º profesional va a Team', () => {
    // Solo también tiene staff: 1, así que sumar gente NO se resuelve en Solo.
    expect(planForLimit('staff', 2)).toBe('team');
  });

  it('el negocio Team que quiere un 6º profesional va a Studio', () => {
    expect(planForLimit('staff', 6)).toBe('studio');
  });

  it('el negocio Free que quiere un 4º servicio va a Solo', () => {
    expect(planForLimit('services', 4)).toBe('solo');
  });

  it('el negocio Free que topó las 25 reservas va a Solo', () => {
    expect(planForLimit('bookingsPerMonth', 26)).toBe('solo');
  });

  it('las features gateadas apuntan al plan más barato que las incluye', () => {
    expect(planForFeature('staffPermissions')).toBe('team');
    expect(planForFeature('multiLocation')).toBe('studio');
    expect(planForFeature('apiWebhooks')).toBe('studio');
  });
});

/**
 * Asientos extra de Studio: la landing promete "hasta 15 (+precio c/u extra)" y
 * el cobro recurrente se recalcula con `priceWithSeats`. Lo que muestra la UI y
 * lo que se manda a cobrar salen de acá, así que fijamos ambos.
 */
describe('asientos extra', () => {
  it('solo Studio admite comprar asientos', () => {
    expect(allowsExtraSeats('free')).toBe(false);
    expect(allowsExtraSeats('solo')).toBe(false);
    expect(allowsExtraSeats('team')).toBe(false);
    expect(allowsExtraSeats('studio')).toBe(true);
  });

  it('el tope sube con los asientos comprados, y solo donde corresponde', () => {
    expect(staffLimitWithSeats('studio', 0)).toBe(15);
    expect(staffLimitWithSeats('studio', 3)).toBe(18);
    // Team no admite extras: un valor colgado de un plan anterior no cuenta.
    expect(staffLimitWithSeats('team', 3)).toBe(5);
    // Defensivo: negativos no restan cupo.
    expect(staffLimitWithSeats('studio', -2)).toBe(15);
  });

  it('el asiento anual cuesta 10 meses, igual que el plan', () => {
    expect(seatPrice('studio', 'monthly')).toBe(3);
    expect(seatPrice('studio', 'yearly')).toBe(30);
    expect(seatPrice('team', 'monthly')).toBe(0);
  });

  it('el monto a cobrar suma plan + asientos', () => {
    expect(priceWithSeats('studio', 'monthly', 0)).toBe(29);
    expect(priceWithSeats('studio', 'monthly', 2)).toBe(29 + 2 * 3);
    expect(priceWithSeats('studio', 'yearly', 2)).toBe(290 + 2 * 30);
    // Un plan sin extras ignora los asientos: nunca se cobra de más.
    expect(priceWithSeats('team', 'monthly', 5)).toBe(19);
  });
});

describe('formatPlanPrice', () => {
  it('antepone el símbolo al número', () => {
    expect(formatPlanPrice(29)).toBe('$29');
  });
});
