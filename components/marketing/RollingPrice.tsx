'use client';

import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 450;

/**
 * Un monto que rueda hasta el nuevo valor cuando cambia (mensual ↔ anual). En la
 * primera carga no se anima: el precio está ahí, no hay que esperarlo.
 */
export function RollingPrice({
  value,
  format,
}: {
  value: number;
  format: (amount: number) => string;
}) {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);

  useEffect(() => {
    const from = shownRef.current;
    if (from === value) return;

    const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const startedAt = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const progress = instant ? 1 : Math.min(1, Math.max(0, now - startedAt) / DURATION_MS);
      const eased = 1 - (1 - progress) ** 4;
      const next = progress === 1 ? value : from + (value - from) * eased;
      shownRef.current = next;
      setShown(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <>
      <span aria-hidden="true">{format(shown)}</span>
      {/* El lector de pantalla recibe solo el precio final. */}
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
