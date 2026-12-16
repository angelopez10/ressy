'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';

/**
 * Una fila de la reserva. La reserva se escribe de arriba a abajo en una sola
 * página: lo ya elegido queda a la vista con "Cambiar", lo actual está abierto y
 * lo que falta se anuncia sin estorbar.
 */
export function StepRow({
  label,
  heading,
  state,
  value,
  detail,
  onEdit,
  children,
}: {
  /** Nombre corto del paso: "Servicio". */
  label: string;
  /** Pregunta del paso cuando está abierto. */
  heading: string;
  state: 'done' | 'active' | 'todo';
  value?: string;
  detail?: string;
  /** Sin esto, la fila ya resuelta no ofrece cambiarse. */
  onEdit?: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations('booking');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previous = useRef(state);

  // Al abrirse (no en la carga inicial), el foco y la vista van al paso nuevo: sin
  // esto, quien usa teclado o lector queda en un botón que ya no existe.
  useEffect(() => {
    const opened = state === 'active' && previous.current !== 'active';
    previous.current = state;
    if (!opened || !headingRef.current) return;
    headingRef.current.focus({ preventScroll: true });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    headingRef.current.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  }, [state]);

  if (state === 'todo') {
    return (
      <li className="border-border text-ink-secondary border-t py-5 first:border-t-0">{label}</li>
    );
  }

  if (state === 'done') {
    return (
      <li className="border-border animate-fade-in flex items-start justify-between gap-4 border-t py-4 first:border-t-0">
        <div className="min-w-0">
          <p className="text-ink-secondary text-sm">{label}</p>
          <p className="text-ink font-semibold first-letter:uppercase">{value}</p>
          {detail && <p className="text-ink-secondary text-sm">{detail}</p>}
        </div>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            aria-label={t('changeStep', { step: label })}
            className="text-accent-hover rounded-button hover:bg-accent-soft -mr-3 h-11 shrink-0 px-3 text-sm font-semibold transition-colors"
          >
            {t('change')}
          </button>
        )}
      </li>
    );
  }

  return (
    <li className="border-border border-t pt-7 pb-8 first:border-t-0">
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-ink scroll-mt-6 text-2xl leading-tight font-bold tracking-tight outline-none lg:text-[1.75rem]"
      >
        {heading}
      </h2>
      <div className="animate-step-in mt-5">{children}</div>
    </li>
  );
}
