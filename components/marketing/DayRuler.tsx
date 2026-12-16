'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

const OPEN = 10;
const CLOSE = 20;
const TICKS = [0, 6, 12, 18, 24];

const pct = (hours: number) => `${(hours / 24) * 100}%`;

/** Hora y minuto de quien visita. */
function localNow(): { hours: number; label: string } {
  const now = new Date();
  const [hour, minute] = [now.getHours(), now.getMinutes()];
  const pad = (n: number) => String(n).padStart(2, '0');
  return { hours: hour + minute / 60, label: `${pad(hour)}:${pad(minute)}` };
}

/**
 * Un día completo en dos barras: el local abre unas horas, la página nunca cierra.
 * La línea marca la hora de quien visita; se calcula al montar porque el servidor no
 * la conoce.
 */
export function DayRuler({ className }: { className?: string }) {
  const t = useTranslations('marketing.finalCta.ruler');
  const [now, setNow] = useState<{ hours: number; label: string } | null>(null);

  useEffect(() => {
    const update = () => setNow(localNow());
    update();
    const timer = setInterval(update, 30_000);
    return () => clearInterval(timer);
  }, []);

  const closed = now ? now.hours < OPEN || now.hours >= CLOSE : false;

  return (
    <div className={className}>
      {/* Alto reservado: el texto llega después de montar. */}
      <p className="min-h-14 text-lg font-medium text-pretty sm:min-h-7">
        {now ? t(closed ? 'closed' : 'open', { time: now.label }) : null}
      </p>

      <div aria-hidden="true" className="relative mt-5 text-sm font-semibold">
        <div className="bg-ink/20 relative h-11 rounded-[5px]">
          <span
            className="bg-ink/50 absolute inset-y-0 flex items-center overflow-hidden rounded-[5px] px-3 whitespace-nowrap"
            style={{ left: pct(OPEN), width: pct(CLOSE - OPEN) }}
          >
            {t('shop')}
          </span>
        </div>
        <div className="bg-surface text-accent-hover mt-1.5 flex h-11 items-center rounded-[5px] px-3">
          {t('page')}
        </div>

        {now ? (
          <span
            className="animate-fade-in bg-warning absolute -top-2 -bottom-2 w-0.5"
            style={{ left: pct(now.hours) }}
          >
            <span className="bg-warning absolute -top-1 -left-[3px] size-2 rounded-full" />
          </span>
        ) : null}
      </div>

      <div aria-hidden="true" className="relative mt-3 h-5 text-sm">
        {TICKS.map((hour) => (
          <span
            key={hour}
            className="absolute"
            style={{
              left: pct(hour),
              transform: `translateX(${hour === 0 ? 0 : hour === 24 ? -100 : -50}%)`,
            }}
          >
            {String(hour).padStart(2, '0')}:00
          </span>
        ))}
      </div>
    </div>
  );
}
