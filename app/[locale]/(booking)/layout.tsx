import type { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

/**
 * Chrome mínimo de la booking page pública: confianza, nada más. La
 * cabecera, con el color y el logo del negocio, la dibuja cada página.
 *
 * Aquí NO va la marca Ressy: mostrarla es una feature de plan (los pagos la
 * quitan) y este layout no conoce el negocio/tier. La renderiza la página con
 * <BookingFooter/> cuando corresponde.
 */
export default async function BookingLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('booking');

  return (
    <div className="bg-surface flex min-h-screen flex-col">
      <div className="mx-auto flex h-12 w-full max-w-[1080px] items-center px-5 sm:px-6">
        <span className="text-ink-secondary flex items-center gap-1.5 text-sm">
          <ShieldCheck className="text-success size-4" aria-hidden="true" />
          {t('secure')}
        </span>
      </div>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
