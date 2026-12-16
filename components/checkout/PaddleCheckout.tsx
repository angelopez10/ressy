'use client';

import type { Locale } from '@/lib/i18n/routing';
import { useRef, useState } from 'react';
import Script from 'next/script';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Link } from '@/lib/i18n/navigation';

interface PaddleJs {
  Environment: { set(environment: 'sandbox'): void };
  Initialize(options: {
    token: string;
    checkout: {
      settings: { displayMode: 'overlay'; theme: 'light'; locale: string; successUrl: string };
    };
    eventCallback(event: { name?: string }): void;
  }): void;
}

declare global {
  interface Window {
    Paddle?: PaddleJs;
  }
}

/**
 * Abre el checkout de Paddle encima de esta página. Al inicializar, Paddle.js lee
 * `_ptxn` de la URL y abre esa transacción solo. Al pagar redirige a `successUrl`;
 * si el usuario cierra sin pagar, queda acá con las opciones de retomar o volver.
 */
export function PaddleCheckout({
  transactionId,
  token,
  locale,
  origin,
}: {
  transactionId: string;
  token: string;
  locale: Locale;
  origin: 'dashboard' | 'onboarding';
}) {
  const t = useTranslations('checkout');
  const [status, setStatus] = useState<'open' | 'closed' | 'completed' | 'failed'>('open');
  const started = useRef(false);

  function start() {
    // Initialize se puede llamar una sola vez por página.
    if (started.current || !window.Paddle) return;
    started.current = true;

    const returnPath = origin === 'onboarding' ? 'welcome' : 'dashboard/upgrade';
    const params = new URLSearchParams({ checkout: transactionId });
    if (token.startsWith('test_')) window.Paddle.Environment.set('sandbox');
    window.Paddle.Initialize({
      token,
      checkout: {
        settings: {
          displayMode: 'overlay',
          theme: 'light',
          locale,
          successUrl: `${window.location.origin}/${returnPath}?${params}`,
        },
      },
      eventCallback: ({ name }) => {
        if (name === 'checkout.completed') setStatus('completed');
        // Cerrar después de pagar, o de un error, no es abandonar.
        if (name === 'checkout.closed') setStatus((s) => (s === 'open' ? 'closed' : s));
        if (name === 'checkout.error') setStatus('failed');
      },
    });
  }

  return (
    <div>
      <Script
        src="https://cdn.paddle.com/paddle/v2/paddle.js"
        onReady={start}
        onError={() => setStatus('failed')}
      />
      <h1 className="text-h2 text-ink">{t(`${status}.title`)}</h1>
      <p className="text-ink-secondary mt-3 max-w-[52ch]" aria-live="polite">
        {t(`${status}.body`)}
      </p>
      {status === 'closed' || status === 'failed' ? (
        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={() => window.location.reload()}>{t('retry')}</Button>
          <Button variant="secondary" asChild>
            <Link href={origin === 'onboarding' ? '/dashboard' : '/dashboard/upgrade'}>
              {t(origin === 'onboarding' ? 'later' : 'plans')}
            </Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
