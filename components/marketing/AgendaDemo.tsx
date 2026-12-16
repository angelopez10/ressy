'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Segmented } from '@/components/ui/Segmented';
import { cn } from '@/lib/utils';

const VERTICALS = ['barber', 'spa', 'clinic', 'fitness', 'legal', 'tattoo'] as const;
type Vertical = (typeof VERTICALS)[number];

type VerticalCopy = { business: string; staff: string[]; services: string[] };

/** [columna, inicio en minutos desde medianoche, duración, índice de servicio] */
type Block = readonly [staff: number, start: number, duration: number, service: number];

const h = (hour: number, minute = 0) => hour * 60 + minute;

const DAY_START = h(9);
const DAY_END = h(14);
const HOURS = [9, 10, 11, 12, 13];
const NOW = h(10, 20);

/**
 * Un día de muestra por rubro. La forma cambia de verdad entre uno y otro: una
 * barbería encadena bloques cortos, un tatuador tiene sesiones de horas. La
 * primera entrada todavía no está al cargar: es la primera que llega.
 */
const DAYS: Record<Vertical, readonly Block[]> = {
  barber: [
    [1, h(11), 45, 0],
    [0, h(9), 45, 0],
    [0, h(10), 30, 1],
    [0, h(10, 45), 45, 0],
    [0, h(12), 60, 3],
    [1, h(9, 30), 60, 3],
    [1, h(12, 15), 30, 2],
    [2, h(9, 15), 45, 1],
    [2, h(10, 30), 90, 3],
  ],
  spa: [
    [0, h(11), 60, 0],
    [0, h(9), 90, 3],
    [1, h(9, 30), 60, 1],
    [1, h(11), 60, 1],
    [1, h(12, 15), 45, 2],
    [2, h(9), 45, 2],
    [2, h(10), 60, 0],
    [2, h(11, 30), 75, 3],
  ],
  clinic: [
    [2, h(11, 30), 30, 2],
    [0, h(9), 30, 1],
    [0, h(9, 45), 90, 3],
    [0, h(11, 45), 45, 0],
    [1, h(9), 45, 0],
    [1, h(10), 30, 1],
    [1, h(10, 45), 45, 0],
    [1, h(12), 30, 2],
    [2, h(9, 30), 90, 3],
  ],
  fitness: [
    [1, h(10, 30), 60, 3],
    [0, h(9), 60, 0],
    [0, h(10), 60, 0],
    [0, h(11, 15), 45, 1],
    [1, h(9), 60, 0],
    [1, h(11, 45), 45, 2],
    [2, h(9, 30), 60, 3],
    [2, h(11), 60, 0],
  ],
  legal: [
    [0, h(11, 15), 60, 0],
    [0, h(9), 90, 1],
    [1, h(9, 30), 60, 3],
    [1, h(11), 60, 1],
    [1, h(12, 15), 30, 2],
    [2, h(9), 45, 0],
    [2, h(10, 15), 105, 1],
  ],
  tattoo: [
    [1, h(12), 45, 2],
    [0, h(9), 180, 0],
    [1, h(9, 30), 120, 0],
    [2, h(9), 60, 1],
    [2, h(10, 30), 30, 3],
    [2, h(11, 15), 90, 0],
  ],
};

/** Índice del servicio corto de cada rubro, para los huecos de 45 min o menos. */
const SHORT_SERVICE: Record<Vertical, number> = {
  barber: 2,
  spa: 2,
  clinic: 1,
  fitness: 2,
  legal: 2,
  tattoo: 2,
};

const FIRST_BOOKABLE = h(10, 30);
const LUNCH = h(13);
const MIN_GAP = 30;
/** Huecos que quedan para que los reserve quien visita la página. */
const LEFT_OPEN = 2;
const FIRST_ARRIVAL_MS = 900;
const ARRIVAL_MS = 800;

type Slot = { id: string; staff: number; start: number; duration: number; service: number };

/**
 * Los horarios que se van a llenar: la primera reserva, los huecos que se llenan
 * solos (`auto`) y los que quedan libres. Los huecos de la tercera columna van
 * siempre entre los automáticos: en móvil esa columna no se ve, y un horario
 * libre invisible haría imposible completar la agenda.
 */
function slotsFor(vertical: Vertical): { slots: Slot[]; auto: number } {
  const blocks = DAYS[vertical];
  const gaps: Slot[] = [];

  for (const staff of [2, 0, 1]) {
    let cursor = FIRST_BOOKABLE;
    const own = blocks.filter((b) => b[0] === staff).sort((a, b) => a[1] - b[1]);
    for (const [start, duration] of [
      ...own.map((b) => [b[1], b[2]] as const),
      [LUNCH, 0] as const,
    ]) {
      const length = start - cursor;
      if (length >= MIN_GAP) {
        const service = length <= 45 ? SHORT_SERVICE[vertical] : 0;
        gaps.push({ id: `${staff}-${cursor}`, staff, start: cursor, duration: length, service });
      }
      cursor = Math.max(cursor, start + duration);
    }
  }

  const [staff, start, duration, service] = blocks[0]!;
  const first: Slot = { id: `${staff}-${start}`, staff, start, duration, service };
  return { slots: [first, ...gaps], auto: 1 + Math.max(0, gaps.length - LEFT_OPEN) };
}

const pct = (minutes: number) => `${((minutes - DAY_START) / (DAY_END - DAY_START)) * 100}%`;
const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/**
 * La agenda del hero, que se llena sola como promete el titular y deja un par de
 * horarios para que los reserve quien visita. Dibujada en HTML con los tokens del
 * producto: nítida en cualquier pantalla y sin imágenes que pesen en el LCP.
 *
 * Las citas inventadas van con `aria-hidden`; el selector de rubro y los horarios
 * libres son botones reales.
 */
export function AgendaDemo({ className }: { className?: string }) {
  const t = useTranslations('marketing.hero.agenda');
  const tVertical = useTranslations('marketing.trust.verticals');
  const [vertical, setVertical] = useState<Vertical>('barber');

  return (
    <div className={className}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          label={t('pick')}
          value={vertical}
          onChange={setVertical}
          options={VERTICALS.map((value) => ({ value, label: tVertical(value) }))}
        />
        <p className="text-accent-foreground text-sm">{t('hint')}</p>
      </div>

      <p className="sr-only">{t('alt')}</p>

      {/* `key`: cada rubro parte su día de cero. */}
      <AgendaDay key={vertical} vertical={vertical} />
    </div>
  );
}

function AgendaDay({ vertical }: { vertical: Vertical }) {
  const t = useTranslations('marketing.hero.agenda');
  const format = useFormatter();
  const ref = useRef<HTMLDivElement>(null);
  const [arrived, setArrived] = useState(0);
  const [mine, setMine] = useState<readonly string[]>([]);
  const [announcement, setAnnouncement] = useState('');

  const { slots, auto } = useMemo(() => slotsFor(vertical), [vertical]);
  const copy = t.raw(`verticals.${vertical}`) as VerticalCopy;
  const clients = t.raw('clients') as string[];

  // Las reservas empiezan a llegar cuando la agenda se ve, y paran: no es un loop.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setArrived(auto);
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        for (let i = 0; i < auto; i++) {
          timers.push(setTimeout(() => setArrived(i + 1), FIRST_ARRIVAL_MS + i * ARRIVAL_MS));
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [auto]);

  const isTaken = (slot: Slot, i: number) => i < arrived || mine.includes(slot.id);
  const left = slots.filter((slot, i) => !isTaken(slot, i)).length;

  // Fecha fija y en UTC: con una fecha viva, servidor y cliente pueden renderizar
  // días distintos y React tira un error de hidratación.
  const sampleDate = new Date(Date.UTC(2026, 6, 30));

  function book(slot: Slot) {
    setMine((prev) => [...prev, slot.id]);
    setAnnouncement(t('booked', { time: clock(slot.start), staff: copy.staff[slot.staff] ?? '' }));
  }

  return (
    <div ref={ref} className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_288px]">
      <p className="sr-only" role="status">
        {announcement}
      </p>

      <div className="border-border bg-surface rounded-card overflow-hidden border">
        <div
          aria-hidden="true"
          className="border-border flex items-baseline justify-between gap-4 border-b px-4 py-3 sm:px-5"
        >
          <span className="text-ink truncate font-semibold">
            {copy.business}
            <span className="text-ink-secondary ml-3 hidden text-sm font-normal first-letter:uppercase sm:inline-block">
              {format.dateTime(sampleDate, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                timeZone: 'UTC',
              })}
            </span>
          </span>
          <span
            key={left}
            className={cn(
              'animate-fade-in shrink-0 text-sm',
              left === 0 ? 'text-accent-hover font-semibold' : 'text-ink-secondary',
            )}
          >
            {t('left', { count: left })}
          </span>
        </div>

        {/* En móvil caben dos profesionales legibles; el tercero aparece desde `sm`. */}
        <div
          aria-hidden="true"
          className="grid grid-cols-[52px_repeat(2,minmax(0,1fr))] sm:grid-cols-[64px_repeat(3,minmax(0,1fr))]"
        >
          <div />
          {copy.staff.map((name, i) => (
            <div
              key={name}
              className={cn(
                'border-border text-ink border-l px-3 py-2.5 text-sm font-medium',
                i === 2 && 'hidden sm:block',
              )}
            >
              {name}
            </div>
          ))}
        </div>

        <div className="border-border relative grid h-[440px] grid-cols-[52px_repeat(2,minmax(0,1fr))] border-t sm:h-[480px] sm:grid-cols-[64px_repeat(3,minmax(0,1fr))]">
          {/* Líneas de hora y de "ahora": una sola capa que cruza todas las
            columnas, por debajo de las citas para no tachar su texto. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {HOURS.slice(1).map((hour) => (
              <span
                key={hour}
                className="bg-border absolute inset-x-0 h-px"
                style={{ top: pct(h(hour)) }}
              />
            ))}
            <span
              className="bg-warning absolute right-0 left-[52px] h-px sm:left-[64px]"
              style={{ top: pct(NOW) }}
            />
          </div>

          <div aria-hidden="true" className="relative">
            {HOURS.map((hour) => (
              <span
                key={hour}
                className="text-ink-secondary absolute right-3 pt-1.5 text-xs"
                style={{ top: pct(h(hour)) }}
              >
                {clock(h(hour))}
              </span>
            ))}
            <span
              className="bg-warning absolute right-0 z-10 size-2 translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ top: pct(NOW) }}
            />
          </div>

          {copy.staff.map((name, column) => (
            <div
              key={name}
              className={cn('border-border relative border-l', column === 2 && 'hidden sm:block')}
            >
              <div
                aria-hidden="true"
                className="text-ink-secondary absolute inset-x-1 bottom-1 rounded-[5px] px-2.5 py-1.5 text-xs"
                style={{
                  top: `calc(${pct(LUNCH)} + 2px)`,
                  backgroundImage:
                    'repeating-linear-gradient(135deg, var(--color-surface-alt) 0 6px, transparent 6px 12px)',
                }}
              >
                {t('blocked')}
              </div>

              {DAYS[vertical].map(([staff, start, duration, service], i) =>
                staff === column && i > 0 ? (
                  <div
                    key={start}
                    aria-hidden="true"
                    className={cn(
                      blockClass(duration),
                      start + duration <= NOW ? 'bg-surface-alt text-ink-secondary' : BOOKED,
                    )}
                    style={blockStyle(start, duration)}
                  >
                    <BlockText
                      title={clients[i] ?? ''}
                      detail={copy.services[service] ?? ''}
                      short={duration <= 30}
                    />
                  </div>
                ) : null,
              )}

              {slots.map((slot, i) =>
                slot.staff === column ? (
                  <SlotButton
                    key={slot.id}
                    slot={slot}
                    state={mine.includes(slot.id) ? 'mine' : i < arrived ? 'arrived' : 'free'}
                    latest={i === arrived - 1 && mine.length === 0}
                    client={clients[(DAYS[vertical].length + i) % clients.length] ?? ''}
                    service={copy.services[slot.service] ?? ''}
                    label={t(mine.includes(slot.id) ? 'booked' : 'book', {
                      time: clock(slot.start),
                      staff: name,
                    })}
                    onBook={() => book(slot)}
                  />
                ) : null,
              )}
            </div>
          ))}
        </div>
      </div>

      <ClientPanel
        business={copy.business}
        staff={copy.staff}
        slots={slots}
        isTaken={isTaken}
        lastBooked={slots.find((slot) => slot.id === mine[mine.length - 1])}
        onBook={book}
      />
    </div>
  );
}

/**
 * La otra mitad de la historia: la página que ve el cliente. Comparte los mismos
 * horarios que la agenda, así que reservar acá hace caer la cita allá, y lo que se
 * ocupa allá deja de ofrecerse acá. Solo desktop, y fuera del foco y del lector:
 * los horarios de la agenda son los mismos botones, ya accesibles.
 */
function ClientPanel({
  business,
  staff,
  slots,
  isTaken,
  lastBooked,
  onBook,
}: {
  business: string;
  staff: string[];
  slots: Slot[];
  isTaken: (slot: Slot, i: number) => boolean;
  lastBooked: Slot | undefined;
  onBook: (slot: Slot) => void;
}) {
  const t = useTranslations('marketing.hero.agenda');
  const ordered = slots
    .map((slot, i) => ({ slot, taken: isTaken(slot, i) }))
    .sort((a, b) => a.slot.start - b.slot.start);

  return (
    <div
      aria-hidden="true"
      className="border-border bg-surface rounded-card hidden flex-col overflow-hidden border lg:flex"
    >
      <p className="border-border text-ink-secondary border-b px-5 py-3 text-sm">
        {t('clientView')}
      </p>
      <p className="bg-ink text-surface px-5 py-4 text-xl leading-tight font-semibold tracking-tight">
        {business}
      </p>
      <div className="flex flex-1 flex-col px-5 pt-5 pb-5">
        <p className="text-ink font-semibold">{t('pickTime')}</p>
        <ul className="mt-3 flex flex-col gap-1.5">
          {ordered.map(({ slot, taken }) => (
            <li key={slot.id}>
              <button
                type="button"
                tabIndex={-1}
                disabled={taken}
                onClick={() => onBook(slot)}
                className={cn(
                  'rounded-button flex h-9 w-full items-center justify-between gap-3 border px-3.5 text-[15px] transition-colors duration-250',
                  taken
                    ? 'bg-surface-alt text-ink-tertiary border-transparent line-through'
                    : 'border-ink/20 text-ink hover:border-accent hover:bg-accent-soft cursor-pointer font-medium',
                )}
              >
                <span>{clock(slot.start)}</span>
                <span className="truncate text-sm font-normal">{staff[slot.staff]}</span>
              </button>
            </li>
          ))}
        </ul>
        {lastBooked ? (
          <p
            key={lastBooked.id}
            className="animate-step-in bg-accent-hover text-accent-foreground rounded-input mt-auto px-3.5 py-3 text-sm leading-snug"
          >
            <span className="block text-[15px] font-semibold">{t('confirmed')}</span>
            {t('booked', { time: clock(lastBooked.start), staff: staff[lastBooked.staff] ?? '' })}
          </p>
        ) : null}
      </div>
    </div>
  );
}

const BOOKED = 'text-ink bg-[color-mix(in_srgb,var(--color-accent)_14%,var(--color-surface))]';
const HIGHLIGHT = 'bg-accent-hover text-accent-foreground z-10';

const blockClass = (duration: number) =>
  cn(
    'absolute inset-x-1 overflow-hidden rounded-[5px] px-2.5 text-left leading-tight',
    duration <= 30 ? 'flex items-center gap-2' : 'flex flex-col items-start py-1.5',
  );

const blockStyle = (start: number, duration: number) => ({
  top: `calc(${pct(start)} + 2px)`,
  height: `calc(${(duration / (DAY_END - DAY_START)) * 100}% - 3px)`,
});

function BlockText({ title, detail, short }: { title: string; detail: string; short: boolean }) {
  return (
    <>
      <span className="max-w-full shrink-0 truncate text-[13px] font-semibold">{title}</span>
      <span className={cn('max-w-full truncate text-xs', short ? 'hidden sm:block' : 'mt-0.5')}>
        {detail}
      </span>
    </>
  );
}

/**
 * Un horario que pasa de libre a reservado. Es el MISMO botón en los dos estados:
 * si se cambiara por un div al reservar, quien navega con teclado perdería el foco.
 */
function SlotButton({
  slot,
  state,
  latest,
  client,
  service,
  label,
  onBook,
}: {
  slot: Slot;
  state: 'free' | 'arrived' | 'mine';
  /** La última en llegar queda destacada hasta que llega otra. */
  latest: boolean;
  client: string;
  service: string;
  label: string;
  onBook: () => void;
}) {
  const t = useTranslations('marketing.hero.agenda');
  const free = state === 'free';
  const arrived = state === 'arrived';
  const short = slot.duration <= 30;

  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={!free || undefined}
      aria-hidden={arrived || undefined}
      tabIndex={arrived ? -1 : undefined}
      onClick={free ? onBook : undefined}
      className={cn(
        blockClass(slot.duration),
        'transition-colors duration-250',
        free
          ? 'group border-ink/20 text-ink-secondary hover:border-accent hover:bg-accent-soft hover:text-accent-hover bg-surface cursor-pointer border border-dashed'
          : 'animate-booking-in cursor-default',
        !free && (latest || state === 'mine' ? HIGHLIGHT : BOOKED),
      )}
      style={blockStyle(slot.start, slot.duration)}
    >
      {free ? (
        <span className="text-[13px]">
          {clock(slot.start)}{' '}
          <span className="group-hover:hidden group-focus-visible:hidden">{t('free')}</span>
          <span className="hidden font-semibold group-hover:inline group-focus-visible:inline">
            {t('reserve')}
          </span>
        </span>
      ) : (
        <BlockText title={state === 'mine' ? t('you') : client} detail={service} short={short} />
      )}
    </button>
  );
}
