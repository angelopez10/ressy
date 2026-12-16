'use client';

import type { Locale } from '@/lib/i18n/routing';
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { createBooking } from '@/lib/booking/actions';
import { formatLongDate, formatMoney, formatSlotTime } from '@/lib/booking/format';
import { track } from '@/lib/analytics';
import type {
  BookingBundle,
  BookingFailure,
  CreateBookingResult,
  SlotDTO,
} from '@/lib/booking/types';
import { BookingAside } from './BookingAside';
import { BusinessHeader } from './BusinessHeader';
import { StepRow } from './StepRow';
import { ServiceStep } from './ServiceStep';
import { StaffStep } from './StaffStep';
import { DateTimeStep } from './DateTimeStep';
import { DetailsStep, type GuestValues } from './DetailsStep';
import { ConfirmationStep } from './ConfirmationStep';

type StepId = 'service' | 'staff' | 'datetime' | 'details' | 'confirm';
const ORDER: StepId[] = ['service', 'staff', 'datetime', 'details', 'confirm'];
const EMPTY_GUEST: GuestValues = { fullName: '', email: '', phone: '', note: '' };

interface Props {
  bundle: BookingBundle;
  locale: Locale;
  source: 'link' | 'qr' | 'instagram' | 'manual' | 'other';
}

/**
 * Orquestador de la reserva: una sola página que se llena fila por fila
 * (servicio, profesional, hora, datos) y termina en la confirmación. Guarda el
 * estado del cliente y pide slots/crea la reserva vía server actions.
 *
 * La carrera de doble-booking es de primera clase: si `createBooking` devuelve
 * `slot_taken`/`slot_unavailable`, volvemos al paso de fecha/hora con un aviso
 * para reofrecer horarios (el motor recalcula al recargar la semana).
 */
export function BookingFlow({ bundle, locale, source }: Props) {
  const t = useTranslations('booking');
  const [step, setStep] = useState<StepId>('service');
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [staffMemberId, setStaffMemberId] = useState<string | null | undefined>(undefined);
  // Sucursal elegida. `null` = todas / negocio de una sola sede.
  const [locationId, setLocationId] = useState<string | null>(null);
  const [slot, setSlot] = useState<SlotDTO | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [conflict, setConflict] = useState<BookingFailure | null>(null);
  const [guest, setGuest] = useState<GuestValues>(EMPTY_GUEST);
  const [isPending, startTransition] = useTransition();

  const businessId = bundle.business.id;

  // Funnel de la booking page (client-side). Solo identificadores/enum, cero PII
  // del cliente final. La vista se cuenta una vez al montar.
  useEffect(() => {
    track('booking_page_viewed', { business_id: businessId });
  }, [businessId]);

  // El paso "details" muestra el formulario ⇒ el visitante lo empezó.
  useEffect(() => {
    if (step === 'details') track('booking_form_started', { business_id: businessId });
  }, [step, businessId]);

  const service = useMemo(
    () => bundle.services.find((s) => s.id === serviceId) ?? null,
    [bundle.services, serviceId],
  );

  const capableStaff = useMemo(() => {
    if (!serviceId) return [];
    const ids = new Set(bundle.serviceStaff[serviceId] ?? []);
    const capable = bundle.staff.filter((s) => ids.has(s.id));
    // Multi-sucursal: al elegir sede solo se ofrecen sus profesionales. El mismo
    // filtro se manda al motor (`locationId` en fetchSlots), así la lista y los
    // horarios nunca se contradicen.
    if (!locationId) return capable;
    return capable.filter((s) => bundle.staffLocations[s.id] === locationId);
  }, [bundle.serviceStaff, bundle.staff, bundle.staffLocations, serviceId, locationId]);

  const selectedStaff = useMemo(
    () => (staffMemberId ? (bundle.staff.find((s) => s.id === staffMemberId) ?? null) : null),
    [bundle.staff, staffMemberId],
  );

  const goStep = useCallback((next: StepId) => {
    setConflict(null);
    setStep(next);
  }, []);

  const onSelectService = useCallback(
    (id: string) => {
      setServiceId(id);
      setSlot(null);
      track('service_selected', { business_id: businessId });
      // Con un solo profesional y una sola sede no hay nada que preguntar.
      const ids = new Set(bundle.serviceStaff[id] ?? []);
      const capable = bundle.staff.filter((s) => ids.has(s.id));
      const only =
        capable.length === 1 && bundle.locations.length === 0 ? capable[0]?.id : undefined;
      setStaffMemberId(only);
      goStep(only ? 'datetime' : 'staff');
    },
    [goStep, businessId, bundle.serviceStaff, bundle.staff, bundle.locations.length],
  );

  const onSelectStaff = useCallback(
    (id: string | null) => {
      setStaffMemberId(id);
      setSlot(null);
      goStep('datetime');
    },
    [goStep],
  );

  const onPickSlot = useCallback(
    (picked: SlotDTO) => {
      setSlot(picked);
      track('slot_selected', { business_id: businessId });
      goStep('details');
    },
    [goStep, businessId],
  );

  const onConfirm = useCallback(
    (guest: { fullName: string; email?: string; phone?: string; note?: string }) => {
      if (!service || !slot) return;
      startTransition(async () => {
        const res: CreateBookingResult = await createBooking({
          businessId,
          serviceId: service.id,
          staffMemberId: staffMemberId ?? null,
          startsAt: slot.startsAtIso,
          guest,
          source,
        });
        if (res.ok) {
          // Cierre del funnel de la booking page.
          track('booking_confirmed', {
            business_id: businessId,
          });
          setToken(res.token);
          setStep('confirm');
        } else if (res.reason === 'slot_taken' || res.reason === 'slot_unavailable') {
          // Perdió la carrera: de vuelta a elegir hora con el aviso.
          setConflict(res.reason);
          setSlot(null);
          setStep('datetime');
        } else {
          setConflict(res.reason);
        }
      });
    },
    [businessId, service, slot, source, staffMemberId],
  );

  const stepIndex = ORDER.indexOf(step);
  const stateOf = (id: StepId) => {
    const index = ORDER.indexOf(id);
    return index < stepIndex ? 'done' : index === stepIndex ? 'active' : 'todo';
  };
  // Mientras se crea la reserva no se puede cambiar lo que se está enviando.
  const edit = (id: StepId) => (isPending ? undefined : () => goStep(id));

  const proName = selectedStaff?.name ?? (staffMemberId === null ? t('staff.any') : null);
  const staffIsChoice = capableStaff.length > 1 || bundle.locations.length > 0;
  const tz = bundle.business.timezone;

  if (step === 'confirm' && service && slot && token) {
    return (
      <>
        <BusinessHeader business={bundle.business} />
        <ConfirmationStep
          business={bundle.business}
          service={service}
          slot={slot}
          proName={proName ?? t('staff.any')}
          locale={locale}
          token={token}
        />
      </>
    );
  }

  return (
    <>
      <BusinessHeader business={bundle.business} />

      <div className="mx-auto w-full max-w-[1080px] px-5 pb-12 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-14 lg:pt-3">
        <ol>
          <StepRow
            label={t('steps.service')}
            heading={t('profile.chooseService')}
            state={stateOf('service')}
            value={service?.name}
            detail={
              service
                ? `${t('profile.minutes', { count: service.durationMin })} · ${formatMoney(service.priceAmount, bundle.business.currency, locale)}`
                : undefined
            }
            onEdit={edit('service')}
          >
            <ServiceStep
              services={bundle.services}
              currency={bundle.business.currency}
              locale={locale}
              onSelect={onSelectService}
            />
          </StepRow>

          <StepRow
            label={t('steps.professional')}
            heading={t('staff.title')}
            state={stateOf('staff')}
            value={proName ?? undefined}
            onEdit={staffIsChoice ? edit('staff') : undefined}
          >
            <StaffStep
              staff={capableStaff}
              onSelect={onSelectStaff}
              locations={bundle.locations}
              locationId={locationId}
              onSelectLocation={setLocationId}
            />
          </StepRow>

          <StepRow
            label={t('steps.datetime')}
            heading={t('datetime.title')}
            state={stateOf('datetime')}
            value={
              slot
                ? `${formatLongDate(new Date(slot.startsAtIso), tz, locale)}, ${formatSlotTime(new Date(slot.startsAtIso), tz, locale)}`
                : undefined
            }
            onEdit={edit('datetime')}
          >
            {service && (
              <DateTimeStep
                business={bundle.business}
                service={service}
                staffMemberId={staffMemberId ?? null}
                locationId={locationId}
                locale={locale}
                conflict={conflict}
                onPick={onPickSlot}
              />
            )}
          </StepRow>

          <StepRow
            label={t('steps.details')}
            heading={t('details.title')}
            state={stateOf('details')}
          >
            {service && (
              <DetailsStep
                business={bundle.business}
                service={service}
                locale={locale}
                values={guest}
                onChange={setGuest}
                submitting={isPending}
                error={conflict}
                onConfirm={onConfirm}
              />
            )}
          </StepRow>
        </ol>

        <div className="lg:sticky lg:top-6 lg:pt-5">
          <BookingAside
            business={bundle.business}
            service={service}
            proName={proName}
            slot={slot}
            locale={locale}
          />
        </div>
      </div>
    </>
  );
}
