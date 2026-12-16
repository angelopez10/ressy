import { getTranslations } from 'next-intl/server';
import { Link } from '@/lib/i18n/navigation';
import { Button } from '@/components/ui/Button';

/**
 * 404 de la booking page: slug inexistente o negocio no publicado. Vive dentro
 * del chrome de `(booking)`, así que hereda la barra superior.
 */
export default async function BookingNotFound() {
  const t = await getTranslations('booking.notFound');

  return (
    <div className="mx-auto w-full max-w-[1080px] px-5 py-12 sm:px-6 lg:py-16">
      <h1 className="text-h2 text-ink max-w-[22ch] text-balance">{t('title')}</h1>
      <p className="text-ink-secondary mt-4 max-w-[56ch] text-lg text-pretty">{t('body')}</p>
      <Button asChild variant="secondary" className="mt-7">
        <Link href="/">{t('cta')}</Link>
      </Button>
    </div>
  );
}
