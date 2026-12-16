import { DateTime } from 'luxon';
import { formatSlotTime } from '@/lib/booking/format';
import { cn } from '@/lib/utils';

const MARGIN_MIN = 30;
const TARGET_HEIGHT = 224;
const GUTTER = 64;

/**
 * El tramo del día donde cae la reserva, con el bloque en su hora real y en la
 * timezone del negocio. Es decorativa: la fecha y la hora van siempre en texto al
 * lado, así que los lectores de pantalla se la saltan.
 */
export function MiniAgenda({
  start,
  durationMin,
  timezone,
  locale,
  title,
  detail,
  className,
}: {
  start: Date;
  durationMin: number;
  timezone: string;
  locale: string;
  title: string;
  detail: string;
  className?: string;
}) {
  const local = DateTime.fromJSDate(start, { zone: timezone });
  const startMin = local.hour * 60 + local.minute;
  const firstHour = Math.max(0, Math.floor((startMin - MARGIN_MIN) / 60));
  const lastHour = Math.ceil((startMin + durationMin + MARGIN_MIN) / 60);
  const hourPx = Math.min(64, Math.max(30, TARGET_HEIGHT / (lastHour - firstHour)));
  const hours = Array.from({ length: lastHour - firstHour }, (_, i) => firstHour + i);
  const blockHeight = (durationMin / 60) * hourPx - 3;

  return (
    <div
      aria-hidden="true"
      className={cn('border-border rounded-input relative overflow-hidden border', className)}
      style={{ height: hours.length * hourPx }}
    >
      {hours.map((hour, i) => (
        <div
          key={hour}
          className={cn('absolute inset-x-0', i > 0 && 'border-border border-t')}
          style={{ top: i * hourPx }}
        >
          <span className="text-ink-secondary block pt-1 pl-3 text-xs">
            {formatSlotTime(
              local
                .startOf('day')
                .set({ hour: hour % 24 })
                .toJSDate(),
              timezone,
              locale,
            )}
          </span>
        </div>
      ))}
      <div className="border-border absolute inset-y-0 border-l" style={{ left: GUTTER }} />
      <div
        // La key repite la entrada cuando cambia la hora elegida.
        key={start.toISOString()}
        className="animate-booking-in bg-accent-hover text-accent-foreground absolute right-1 overflow-hidden rounded-[5px] px-2.5 py-1 leading-tight"
        style={{
          left: GUTTER + 4,
          top: ((startMin - firstHour * 60) / 60) * hourPx + 2,
          height: Math.max(22, blockHeight),
        }}
      >
        <span className="block truncate text-[13px] font-semibold">{title}</span>
        {blockHeight >= 38 && <span className="block truncate text-xs">{detail}</span>}
      </div>
    </div>
  );
}
