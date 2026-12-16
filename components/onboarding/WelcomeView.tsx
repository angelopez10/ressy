'use client';

import { useConfirmCheckout } from '@/components/checkout/useConfirmCheckout';
import { Step5Done } from './Step5Done';

/**
 * Celebración del onboarding tras pagar un plan. Confirma el pago de fondo: la
 * pantalla no depende del resultado, el plan se refleja en el dashboard.
 */
export function WelcomeView({
  slug,
  accentColor,
  checkoutId,
}: {
  slug: string;
  accentColor: string;
  checkoutId: string | null;
}) {
  useConfirmCheckout(checkoutId);
  return <Step5Done slug={slug} accentColor={accentColor} />;
}
