'use client';

import type { Locale } from '@/lib/i18n/routing';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { formatMoney } from '@/lib/booking/format';
import { guestDetailsSchema } from '@/lib/booking/schema';
import type { BookingBusinessDTO, BookingFailure, BookingServiceDTO } from '@/lib/booking/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

export interface GuestValues {
  fullName: string;
  email: string;
  phone: string;
  note: string;
}

interface Props {
  business: BookingBusinessDTO;
  service: BookingServiceDTO;
  locale: Locale;
  /** Viven en `BookingFlow`: si otro toma la hora y hay que elegir de nuevo, no se pierden. */
  values: GuestValues;
  onChange: (values: GuestValues) => void;
  submitting: boolean;
  error: BookingFailure | null;
  onConfirm: (guest: { fullName: string; email?: string; phone?: string; note?: string }) => void;
}

type FieldErrors = Partial<Record<'fullName' | 'email' | 'phone', string>>;

/**
 * Paso 4: datos del cliente (guest checkout) y lo que paga. Valida con el mismo
 * esquema Zod del server action (CLAUDE.md §6).
 */
export function DetailsStep({
  business,
  service,
  locale,
  values,
  onChange,
  submitting,
  error,
  onConfirm,
}: Props) {
  const t = useTranslations('booking.details');
  const errT = useTranslations('booking.errors');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [noteOpen, setNoteOpen] = useState(values.note !== '');

  const set = (patch: Partial<GuestValues>) => onChange({ ...values, ...patch });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const parsed = guestDetailsSchema.safeParse(values);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        // El `message` es un código i18n (ver schema.ts); lo traducimos aquí.
        if (field === 'fullName' || field === 'email' || field === 'phone') {
          next[field] ??= errT(issue.message);
        }
      }
      setErrors(next);
      const first = (['fullName', 'email', 'phone'] as const).find((f) => next[f]);
      if (first) event.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setErrors({});
    onConfirm(parsed.data);
  }

  return (
    <form noValidate onSubmit={submit} className="max-w-xl">
      <p className="text-ink-secondary -mt-3 mb-6">{t('guestHint')}</p>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('name')} error={errors.fullName} className="sm:col-span-2">
          {(field) => (
            <Input
              {...field}
              name="fullName"
              autoComplete="name"
              value={values.fullName}
              placeholder={t('namePlaceholder')}
              onChange={(e) => set({ fullName: e.target.value })}
            />
          )}
        </Field>
        <Field label={t('email')} error={errors.email}>
          {(field) => (
            <Input
              {...field}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={values.email}
              placeholder={t('emailPlaceholder')}
              onChange={(e) => set({ email: e.target.value })}
            />
          )}
        </Field>
        <Field label={t('phone')} error={errors.phone}>
          {(field) => (
            <Input
              {...field}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={values.phone}
              placeholder={t('phonePlaceholder')}
              onChange={(e) => set({ phone: e.target.value })}
            />
          )}
        </Field>
        <div className="sm:col-span-2">
          {noteOpen ? (
            <Field label={t('note')}>
              {(field) => (
                <Textarea
                  {...field}
                  rows={3}
                  // Se abre por un toque explícito: el siguiente gesto es escribir.
                  autoFocus={values.note === ''}
                  value={values.note}
                  placeholder={t('notePlaceholder')}
                  onChange={(e) => set({ note: e.target.value })}
                />
              )}
            </Field>
          ) : (
            <button
              type="button"
              onClick={() => setNoteOpen(true)}
              className="text-accent-hover rounded-button hover:bg-accent-soft -mx-3 h-11 px-3 text-sm font-semibold transition-colors"
            >
              {t('addNote')}
            </button>
          )}
        </div>
      </div>

      <dl className="border-border mt-6 flex flex-col gap-1.5 border-t pt-5">
        <div className="text-ink flex items-baseline justify-between gap-4">
          <dt className="font-semibold">{t('payAtVenue')}</dt>
          <dd className="text-2xl font-semibold tracking-tight">
            {formatMoney(service.priceAmount, business.currency, locale)}
          </dd>
        </div>
      </dl>
      {error && error !== 'slot_taken' && error !== 'slot_unavailable' && (
        <p role="alert" className="bg-warning-soft text-warning rounded-input mt-5 px-4 py-3">
          {error === 'contact_required'
            ? errT('contactRequired')
            : error === 'at_capacity'
              ? errT('atCapacity')
              : errT('generic')}
        </p>
      )}

      <Button type="submit" size="lg" className="mt-6 w-full" loading={submitting}>
        {t('confirm')}
      </Button>
    </form>
  );
}

function Field({
  label,
  error,
  className,
  children,
}: {
  label: string;
  error?: string;
  className?: string;
  /** Recibe lo que conecta el control con su label y su error. */
  children: (field: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby': string | undefined;
  }) => ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={className}>
      <label htmlFor={id} className="text-ink mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? errorId : undefined,
      })}
      {error && (
        <p id={errorId} className="text-warning mt-1.5 text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
