'use client';

import type { Locale } from '@/lib/i18n/routing';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { cancelBooking, rescheduleBooking } from '@/lib/booking/actions';
import { formatLongDate, formatSlotTime, timezoneLabel } from '@/lib/booking/format';
import type {
  BookingBusinessDTO,
  BookingServiceDTO,
  BookingFailure,
  PublicBookingView,
  SlotDTO,
} from '@/lib/booking/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { DateTimeStep } from './DateTimeStep';
import { MiniAgenda } from './MiniAgenda';

interface Props {
  view: PublicBookingView;
  token: string;
  locale: Locale;
}

type Mode = 'view' | 'reschedule' | 'confirmCancel' | 'cancelled' | 'rescheduled';

const LIVE_STATUSES = new Set(['confirmed', 'pending_payment', 'rescheduled']);

/**
 * Pantalla de gestión sin login (por token): reagendar o cancelar, respetando la
 * ventana de cancelación del negocio. Las transiciones pasan por las RPCs
 * centrales (migración 07); nunca se muta el estado a mano.
 */
export function ManageBooking({ view, token, locale }: Props) {
  const t = useTranslations('booking.manage');
  const errT = useTranslations('booking.errors');
  const [mode, setMode] = useState<Mode>('view');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<BookingFailure | null>(null);
  const [movedTo, setMovedTo] = useState<SlotDTO | null>(null);
  const [isPending, startTransition] = useTransition();

  const tz = view.timezone;
  const start = new Date(view.startsAtIso);
  const canManage = LIVE_STATUSES.has(view.status);

  const business: BookingBusinessDTO = {
    id: view.businessId,
    slug: view.businessSlug,
    name: view.businessName,
    category: null,
    timezone: view.timezone,
    currency: view.currency,
    accentColor: null,
    logoUrl: null,
    hoursSummary: null,
  };
  const service: BookingServiceDTO = {
    id: view.serviceId,
    name: view.serviceName,
    description: null,
    durationMin: view.serviceDurationMin,
    priceAmount: view.priceAmount,
    bufferBeforeMin: 0,
    bufferAfterMin: 0,
  };

  function onCancel() {
    startTransition(async () => {
      const res = await cancelBooking({ token, reason });
      if (res.ok) setMode('cancelled');
      else setError(res.reason);
    });
  }

  function onReschedule(slot: SlotDTO) {
    startTransition(async () => {
      const res = await rescheduleBooking({
        token,
        startsAt: slot.startsAtIso,
        staffMemberId: view.staffMemberId,
      });
      if (res.ok) {
        setMovedTo(slot);
        setMode('rescheduled');
      } else {
        setError(res.reason);
        // slot_taken se muestra dentro del picker vía la prop `conflict`.
      }
    });
  }

  const when = (date: Date) =>
    `${formatLongDate(date, tz, locale)}, ${formatSlotTime(date, tz, locale)}`;

  // Todo lo que no es "el horario ya no está" (eso lo muestra el propio picker).
  const failure =
    error === 'outside_window'
      ? t('outsideWindow', { hours: view.cancellationWindowHours ?? 24 })
      : error && error !== 'slot_taken' && error !== 'slot_unavailable'
        ? errT('generic')
        : null;
  const failureNotice = failure && (
    <p role="alert" className="bg-warning-soft text-warning rounded-input mt-5 px-4 py-3">
      {failure}
    </p>
  );

  const agenda = (date: Date) => (
    <MiniAgenda
      start={date}
      durationMin={view.serviceDurationMin}
      timezone={tz}
      locale={locale}
      title={view.serviceName}
      detail={view.staffName}
      className="mt-8"
    />
  );

  // Resultado terminal: cancelada o reagendada con éxito.
  if (mode === 'cancelled') {
    return (
      <Shell title={t('cancelledOk')}>
        <p className="text-ink-secondary mt-3 text-lg">
          {view.serviceName}, {when(start)}
        </p>
      </Shell>
    );
  }
  if (mode === 'rescheduled' && movedTo) {
    return (
      <Shell title={t('rescheduledOk')}>
        <p className="text-ink mt-3 text-lg font-medium first-letter:uppercase">
          {when(new Date(movedTo.startsAtIso))}
        </p>
        <p className="text-ink-secondary">
          {view.serviceName}, {view.staffName}
        </p>
        {agenda(new Date(movedTo.startsAtIso))}
      </Shell>
    );
  }

  if (mode === 'reschedule') {
    return (
      <Shell title={t('rescheduleTitle')} wide>
        <p className="text-ink-secondary mt-3 mb-7">{t('currentTime', { when: when(start) })}</p>
        <DateTimeStep
          business={business}
          service={service}
          locationId={null}
          staffMemberId={view.staffMemberId}
          locale={locale}
          conflict={error === 'slot_taken' || error === 'slot_unavailable' ? error : null}
          confirmLabel={t('saveReschedule')}
          submitting={isPending}
          onPick={onReschedule}
        />
        {failureNotice}
        <Button
          variant="ghost"
          className="mt-6 -ml-5"
          disabled={isPending}
          onClick={() => {
            setError(null);
            setMode('view');
          }}
        >
          {t('keepTime')}
        </Button>
      </Shell>
    );
  }

  return (
    <Shell title={t('title')}>
      <div className="mt-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-ink text-xl leading-snug font-semibold tracking-tight first-letter:uppercase">
            {when(start)}
          </p>
          <p className="text-ink-secondary text-sm">{timezoneLabel(tz, start)}</p>
        </div>
        <Badge tone={canManage ? 'success' : 'neutral'}>{t(`status.${view.status}`)}</Badge>
      </div>
      <p className="text-ink mt-3">
        {view.serviceName}, {view.staffName}
      </p>
      <p className="text-ink-secondary text-sm">{view.businessName}</p>

      {canManage && agenda(start)}

      {mode === 'confirmCancel' ? (
        <div className="animate-step-in mt-8">
          <h2 className="text-h3 text-ink">{t('confirmCancelTitle')}</h2>
          <p className="text-ink-secondary mt-1">{t('confirmCancelBody')}</p>
          <label className="mt-4 block">
            <span className="text-ink mb-1.5 block text-sm font-medium">{t('cancelReason')}</span>
            <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          {failureNotice}
          <div className="mt-5 flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={() => setMode('view')}>
              {t('keep')}
            </Button>
            <Button variant="destructive" className="flex-1" loading={isPending} onClick={onCancel}>
              {t('cancel')}
            </Button>
          </div>
        </div>
      ) : (
        canManage && (
          <div className="mt-7 flex flex-wrap gap-2.5">
            <Button
              onClick={() => {
                setError(null);
                setMode('reschedule');
              }}
            >
              {t('reschedule')}
            </Button>
            <Button
              variant="ghost"
              className="text-warning"
              onClick={() => {
                setError(null);
                setMode('confirmCancel');
              }}
            >
              {t('cancel')}
            </Button>
          </div>
        )
      )}
    </Shell>
  );
}

function Shell({
  title,
  wide = false,
  children,
}: {
  title: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`mx-auto w-full px-5 py-10 sm:px-6 lg:py-14 ${wide ? 'max-w-[800px]' : 'max-w-[560px]'}`}
    >
      <h1 className="text-h2 text-ink text-balance">{title}</h1>
      {children}
    </div>
  );
}
