'use client';

import type { Locale } from '@/lib/i18n/routing';
import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DateTime, Info } from 'luxon';
import { useTranslations } from 'next-intl';
import { fetchSlots } from '@/lib/booking/actions';
import {
  businessDayKey,
  formatMediumDate,
  formatSlotTime,
  timezoneLabel,
} from '@/lib/booking/format';
import type {
  BookingBusinessDTO,
  BookingFailure,
  BookingServiceDTO,
  SlotDTO,
} from '@/lib/booking/types';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

interface Props {
  business: BookingBusinessDTO;
  service: BookingServiceDTO;
  staffMemberId: string | null;
  /** Sucursal elegida (multi-sucursal). null = todas / sede única. */
  locationId: string | null;
  locale: Locale;
  conflict: BookingFailure | null;
  /** Texto del botón final; al reagendar, ese botón ya confirma el cambio. */
  confirmLabel?: string;
  submitting?: boolean;
  onPick: (slot: SlotDTO) => void;
}

const PARTS = ['morning', 'afternoon', 'evening'] as const;

/** Mañana hasta las 12, tarde hasta las 19, noche después. Hora del negocio. */
function partOfDay(hour: number): (typeof PARTS)[number] {
  if (hour < 12) return 'morning';
  return hour < 19 ? 'afternoon' : 'evening';
}

/**
 * Paso 3: fecha y hora. Trae los slots del mes visible en UNA llamada al motor
 * (server action) y los agrupa por día en la tz del negocio. Autoselecciona HOY (o
 * el primer día disponible) para mostrar horas sin tocar el calendario. Toda hora
 * se formatea en la timezone del negocio con su label visible (CLAUDE.md §3).
 *
 * La barra bajo cada día dice cuántas horas le quedan respecto al día más libre
 * del mes: se ve de un vistazo dónde hay espacio.
 */
export function DateTimeStep({
  business,
  service,
  staffMemberId,
  locationId,
  locale,
  conflict,
  confirmLabel,
  submitting = false,
  onPick,
}: Props) {
  const t = useTranslations('booking.datetime');
  const tz = business.timezone;
  const errT = useTranslations('booking.errors');

  const todayKey = DateTime.now().setZone(tz).toISODate() ?? '';
  const [month, setMonth] = useState(() => DateTime.now().setZone(tz).startOf('month'));
  const [slotsByDay, setSlotsByDay] = useState<Map<string, SlotDTO[]>>(new Map());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<SlotDTO | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);

  const currentMonth = DateTime.now().setZone(tz).startOf('month');
  const canGoPrev = month > currentMonth;
  const nextMonthLabel = month.plus({ months: 1 }).setLocale(locale).toFormat('LLLL');

  useEffect(() => {
    let active = true;
    setStatus('loading');
    const from = month.toUTC().toISO()!;
    const to = month.endOf('month').plus({ days: 1 }).startOf('day').toUTC().toISO()!;

    fetchSlots({
      businessId: business.id,
      serviceId: service.id,
      staffMemberId,
      locationId,
      fromIso: from,
      toIso: to,
    })
      .then((slots) => {
        if (!active) return;
        const grouped = new Map<string, SlotDTO[]>();
        for (const s of slots) {
          const key = businessDayKey(new Date(s.startsAtIso), tz);
          (grouped.get(key) ?? grouped.set(key, []).get(key)!).push(s);
        }
        setSlotsByDay(grouped);
        // Default: HOY si tiene disponibilidad; si no, el primer día del mes que
        // la tenga. Así se ven horas de inmediato sin tocar el calendario.
        const firstDay =
          grouped.has(todayKey) && month.hasSame(currentMonth, 'month')
            ? todayKey
            : ([...grouped.keys()].sort()[0] ?? null);
        setSelectedDay(firstDay);
        setSelected(null);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (!active) return;
        // Un fallo de red NO es "no hay horas": decirlo así pierde la reserva.
        console.error('[booking:slots] no se pudieron cargar los horarios', {
          businessId: business.id,
          error,
        });
        setSlotsByDay(new Map());
        setSelectedDay(null);
        setSelected(null);
        setStatus('failed');
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business.id, service.id, staffMemberId, locationId, month, tz, attempt]);

  const daySlots = selectedDay ? (slotsByDay.get(selectedDay) ?? []) : [];
  const goNext = () => setMonth((m) => m.plus({ months: 1 }));

  return (
    <div>
      {conflict && (
        <p role="alert" className="bg-warning-soft text-warning rounded-input mb-5 px-4 py-3">
          {conflict === 'slot_taken' ? errT('slotTaken') : errT('slotUnavailable')}
        </p>
      )}

      <div className="grid gap-x-10 gap-y-7 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <MonthCalendar
          month={month}
          todayKey={todayKey}
          locale={locale}
          slotsByDay={slotsByDay}
          selectedDay={selectedDay}
          canGoPrev={canGoPrev}
          onPrev={() => setMonth((m) => m.minus({ months: 1 }))}
          onNext={goNext}
          onSelectDay={(key) => {
            setSelectedDay(key);
            setSelected(null);
          }}
        />

        <div className="md:min-h-80">
          {status === 'loading' ? (
            <SlotSkeleton />
          ) : status === 'failed' ? (
            <div role="alert">
              <p className="text-ink">{t('failed')}</p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-3"
                onClick={() => setAttempt((n) => n + 1)}
              >
                {t('retry')}
              </Button>
            </div>
          ) : daySlots.length === 0 ? (
            <div>
              <p className="text-ink">{t('none')}</p>
              <Button size="sm" variant="secondary" className="mt-3" onClick={goNext}>
                {t('seeMonth', { month: nextMonthLabel })}
              </Button>
            </div>
          ) : (
            <div key={selectedDay} className="animate-fade-in">
              <h3 className="text-ink font-semibold first-letter:uppercase">
                {DateTime.fromISO(selectedDay!, { zone: tz })
                  .setLocale(locale)
                  .toLocaleString({ weekday: 'long', day: 'numeric', month: 'long' })}
              </h3>
              <p className="text-ink-secondary text-sm">
                {timezoneLabel(tz, new Date(daySlots[0]!.startsAtIso))}
              </p>

              {PARTS.map((part) => {
                const slots = daySlots.filter(
                  (s) => partOfDay(DateTime.fromISO(s.startsAtIso, { zone: tz }).hour) === part,
                );
                if (slots.length === 0) return null;
                return (
                  <div key={part} className="mt-5">
                    <p className="text-ink-secondary mb-2 text-sm">{t(part)}</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-3">
                      {slots.map((s) => {
                        const isSelected = selected?.startsAtIso === s.startsAtIso;
                        return (
                          <button
                            key={s.startsAtIso}
                            type="button"
                            data-testid="slot-chip"
                            onClick={() => setSelected(s)}
                            aria-pressed={isSelected}
                            className={cn(
                              'rounded-button h-11 border text-[15px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97]',
                              isSelected
                                ? 'border-accent-hover bg-accent-hover text-accent-foreground'
                                : 'border-ink/15 text-ink hover:border-accent hover:bg-accent-soft',
                            )}
                          >
                            {formatSlotTime(new Date(s.startsAtIso), tz, locale)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Aparece al elegir hora: barra fija abajo en móvil, pegada al pie del
          paso en desktop (en un día con muchas horas no queda bajo el pliegue). El espaciador evita que la barra tape las últimas horas. */}
      {selected && (
        <>
          <div aria-hidden="true" className="h-24 lg:hidden" />
          <div className="border-border bg-surface max-lg:animate-sheet-in fixed inset-x-0 bottom-0 z-20 border-t px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:sticky lg:mt-7 lg:px-0 lg:py-4">
            <div className="mx-auto flex max-w-[1080px] items-center justify-between gap-4">
              <p className="text-ink leading-tight font-semibold">
                <span className="block first-letter:uppercase">
                  {formatMediumDate(new Date(selected.startsAtIso), tz, locale)}
                </span>
                <span className="text-ink-secondary block text-sm font-normal">
                  {formatSlotTime(new Date(selected.startsAtIso), tz, locale)}
                </span>
              </p>
              <Button loading={submitting} onClick={() => onPick(selected)}>
                {confirmLabel ?? t('continue')}
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MonthCalendar({
  month,
  todayKey,
  locale,
  slotsByDay,
  selectedDay,
  canGoPrev,
  onPrev,
  onNext,
  onSelectDay,
}: {
  month: DateTime;
  todayKey: string;
  locale: string;
  slotsByDay: Map<string, SlotDTO[]>;
  selectedDay: string | null;
  canGoPrev: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSelectDay: (key: string) => void;
}) {
  const t = useTranslations('booking.datetime');
  const weekdays = useMemo(() => Info.weekdays('narrow', { locale }), [locale]);
  const leading = month.weekday - 1; // ISO: 1=Mon → 0 blanks before Monday
  const daysInMonth = month.daysInMonth ?? 30;
  const monthLabel = month.setLocale(locale).toLocaleString({ month: 'long', year: 'numeric' });
  const busiest = Math.max(1, ...[...slotsByDay.values()].map((slots) => slots.length));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-ink font-semibold first-letter:uppercase" aria-live="polite">
          {monthLabel}
        </span>
        <span className="-mr-2 flex">
          <MonthButton label={t('prevMonth')} disabled={!canGoPrev} onClick={onPrev}>
            <ChevronLeft className="size-5" aria-hidden="true" />
          </MonthButton>
          <MonthButton label={t('nextMonth')} onClick={onNext}>
            <ChevronRight className="size-5" aria-hidden="true" />
          </MonthButton>
        </span>
      </div>

      <div
        aria-hidden="true"
        className="text-ink-secondary mb-1 grid grid-cols-7 gap-1 text-center text-xs"
      >
        {weekdays.map((w, i) => (
          <span key={i}>{w}</span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: leading }).map((_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = month.set({ day: i + 1 });
          const key = day.toISODate() ?? '';
          const count = slotsByDay.get(key)?.length ?? 0;
          const isSelected = key === selectedDay;
          return (
            <button
              key={key}
              type="button"
              disabled={count === 0}
              aria-pressed={isSelected}
              aria-current={key === todayKey ? 'date' : undefined}
              aria-label={t('dayLabel', {
                date: day
                  .setLocale(locale)
                  .toLocaleString({ weekday: 'long', day: 'numeric', month: 'long' }),
                count,
              })}
              onClick={() => onSelectDay(key)}
              className={cn(
                'rounded-button flex h-11 flex-col items-center justify-center gap-1 text-[15px] transition-colors',
                isSelected && 'bg-ink font-semibold text-white',
                !isSelected && count > 0 && 'text-ink hover:bg-surface-alt font-medium',
                count === 0 && 'text-ink-tertiary',
                key === todayKey && !isSelected && 'ring-ink/25 ring-1 ring-inset',
              )}
            >
              <span className="leading-none">{i + 1}</span>
              <span
                className={cn(
                  'h-[3px] rounded-full',
                  count === 0 ? 'bg-transparent' : isSelected ? 'bg-white' : 'bg-accent',
                )}
                style={{ width: 4 + Math.round((count / busiest) * 16) }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MonthButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="text-ink hover:bg-surface-alt rounded-button flex size-11 items-center justify-center transition-colors disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function SlotSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="bg-surface-alt h-5 w-44 rounded-[5px]" />
      <div className="mt-8 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-3">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="bg-surface-alt rounded-button h-11" />
        ))}
      </div>
    </div>
  );
}
