import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PaddleCheckout } from '@/components/checkout/PaddleCheckout';
import { Button } from '@/components/ui/Button';
import { Link } from '@/lib/i18n/navigation';
import type { Locale } from '@/lib/i18n/routing';

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ _ptxn?: string; from?: string }>;
};

export const metadata: Metadata = { robots: { index: false } };

/**
 * Página de pago de los planes. Es también el "default payment link" de Paddle: sus
 * correos (tarjeta vencida, pago pendiente) traen acá con `?_ptxn=`, a veces sin
 * sesión iniciada. Por eso no exige login; la transacción ya dice quién paga.
 */
export default async function CheckoutPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { _ptxn: transactionId, from } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations('checkout');

  const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;

  return (
    <main className="container-page flex min-h-screen flex-col justify-center py-16">
      {transactionId && token ? (
        <PaddleCheckout
          transactionId={transactionId}
          token={token}
          locale={locale}
          origin={from === 'onboarding' ? 'onboarding' : 'dashboard'}
        />
      ) : (
        <div>
          <h1 className="text-h2 text-ink">{t('missing.title')}</h1>
          <p className="text-ink-secondary mt-3 max-w-[52ch]">{t('missing.body')}</p>
          <Button asChild className="mt-7">
            <Link href="/dashboard/upgrade">{t('plans')}</Link>
          </Button>
        </div>
      )}
    </main>
  );
}
