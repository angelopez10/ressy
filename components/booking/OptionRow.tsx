import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

/** Fila tocable de una lista de opciones (servicio, profesional). Un toque elige y avanza. */
export function OptionRow({
  title,
  detail,
  leading,
  trailing,
  onClick,
}: {
  title: string;
  detail?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  onClick: () => void;
}) {
  return (
    <li className="border-border border-t first:border-t-0">
      <button
        type="button"
        onClick={onClick}
        className="group hover:bg-surface-alt active:bg-accent-soft rounded-input -mx-3 flex min-h-16 w-[calc(100%+1.5rem)] items-center gap-4 px-3 py-4 text-left transition-colors"
      >
        {leading}
        <span className="min-w-0 flex-1">
          <span className="text-ink block text-[17px] leading-snug font-semibold">{title}</span>
          {detail && (
            <span className="text-ink-secondary mt-0.5 block text-sm text-pretty">{detail}</span>
          )}
        </span>
        {trailing}
        <ChevronRight
          className="text-ink-secondary ease-smooth size-5 shrink-0 transition-transform duration-250 group-hover:translate-x-1"
          aria-hidden="true"
        />
      </button>
    </li>
  );
}
