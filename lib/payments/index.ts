import 'server-only';

/**
 * Punto de entrada de la capa de pagos. La UI y los route handlers piden acá un
 * proveedor; nunca instancian uno concreto ni llaman a su API (CLAUDE.md §3).
 */

import { PaddleBilling } from './paddle/billing';
import type { SubscriptionBilling } from './billing.types';

const billing = new PaddleBilling();

/** Suscripciones a los planes de Ressy. */
export function getSubscriptionBilling(): SubscriptionBilling {
  return billing;
}
