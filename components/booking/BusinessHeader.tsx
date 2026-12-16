import type { BookingBusinessDTO } from '@/lib/booking/types';
import { needsLightText } from '@/lib/booking/color';
import { cn } from '@/lib/utils';

/**
 * Cabecera del negocio: una banda plena con SU color, su logo y su nombre. Es la
 * página del negocio, no la de Ressy, así que su color es lo primero que se ve.
 */
export function BusinessHeader({ business }: { business: BookingBusinessDTO }) {
  const light = !business.accentColor || needsLightText(business.accentColor);

  return (
    <header>
      <div style={{ background: business.accentColor ?? 'var(--color-accent)' }}>
        <div className="mx-auto flex w-full max-w-[1080px] items-center gap-4 px-5 py-6 sm:px-6 lg:py-9">
          <div className="bg-surface text-ink rounded-card flex size-14 shrink-0 items-center justify-center overflow-hidden text-2xl font-bold lg:size-16">
            {business.logoUrl ? (
              // Logo remoto arbitrario (Supabase storage / URL del negocio); <img>
              // evita configurar remotePatterns de next/image para cada host.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={business.logoUrl} alt="" className="size-full object-cover" />
            ) : (
              <span aria-hidden="true">{business.name.charAt(0)}</span>
            )}
          </div>
          <h1
            className={cn(
              'min-w-0 text-[1.625rem] leading-tight font-bold tracking-tight text-balance lg:text-4xl',
              light ? 'text-white' : 'text-ink',
            )}
          >
            {business.name}
          </h1>
        </div>
      </div>

      {/* Fuera de la banda: es texto chico y el color de marca no garantiza contraste. */}
      {(business.category || business.hoursSummary) && (
        <div className="border-border border-b">
          <p className="text-ink-secondary mx-auto flex w-full max-w-[1080px] flex-wrap gap-x-6 gap-y-0.5 px-5 py-3 text-sm sm:px-6">
            {business.category && <span className="text-ink font-medium">{business.category}</span>}
            {business.hoursSummary && <span>{business.hoursSummary}</span>}
          </p>
        </div>
      )}
    </header>
  );
}
