'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Selector de una opción entre pocas, con la pastilla que se desliza a la activa.
 * Si no cabe en el ancho (móvil), hace scroll horizontal dentro de sí mismo.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Nombre accesible del grupo. */
  label: string;
  className?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const active = list.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (active) setPill({ left: active.offsetLeft, width: active.offsetWidth });
    };
    measure();
    // Observa los botones, no solo la lista: la fuente web cambia su ancho al cargar.
    const observer = new ResizeObserver(measure);
    for (const child of list.children) observer.observe(child);
    return () => observer.disconnect();
  }, [value, options]);

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'bg-surface-alt rounded-card inline-block max-w-full [scrollbar-width:none] overflow-x-auto p-1',
        className,
      )}
    >
      <div ref={listRef} className="relative flex w-max">
        {pill ? (
          <span
            aria-hidden="true"
            className="bg-surface border-border rounded-button ease-smooth absolute inset-y-0 left-0 border transition-[transform,width] duration-250"
            style={{ width: pill.width, transform: `translateX(${pill.left}px)` }}
          />
        ) : null}
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={cn(
                'rounded-button relative h-9 px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:-outline-offset-2',
                active ? 'text-ink' : 'text-ink-secondary hover:text-ink',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
