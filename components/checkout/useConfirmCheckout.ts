'use client';

import { useEffect, useState } from 'react';
import { confirmCheckout } from '@/lib/dashboard/subscription.actions';

const ATTEMPTS = 6;
const WAIT_MS = 2000;

/**
 * Confirma el pago al volver del checkout. Paddle crea la suscripción unos segundos
 * después de cobrar, así que reintenta un rato; si no alcanza, la aplica el webhook.
 */
export function useConfirmCheckout(checkoutId: string | null, onActive?: () => void) {
  const [confirming, setConfirming] = useState(checkoutId !== null);

  useEffect(() => {
    if (!checkoutId) return;
    let active = true;
    (async () => {
      for (let i = 0; active && i < ATTEMPTS; i++) {
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
        if (!active) return;
        const { status } = await confirmCheckout(checkoutId);
        if (status === 'pending') continue;
        if (active && status === 'active') onActive?.();
        break;
      }
      if (active) setConfirming(false);
    })();
    return () => {
      active = false;
    };
    // `onActive` queda fuera: cambia en cada render y reiniciaría los intentos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutId]);

  return confirming;
}
