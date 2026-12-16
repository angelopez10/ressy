'use client';

import type { Locale } from '@/lib/i18n/routing';
import { useEffect, useState } from 'react';
import { DateTime } from 'luxon';
import { useTranslations } from 'next-intl';
import {
  CATEGORIES,
  COUNTRIES,
  CURRENCIES,
  countryByCode,
  type CategoryKey,
} from '@/lib/onboarding/countries';
import { Input } from '@/components/ui/Input';
import { Field, Select } from './fields';

export interface BasicsState {
  name: string;
  ownerName: string;
  category: CategoryKey;
  country: string;
  timezone: string;
  currency: string;
}

/** Etiqueta de zona: "Santiago · GMT-3" (offset del momento, respeta DST). */
function tzLabel(tz: string): string {
  const city = tz.split('/').pop()?.replaceAll('_', ' ') ?? tz;
  const gmt = DateTime.now().setZone(tz).toFormat('ZZZZ');
  return `${city} · ${gmt}`;
}

interface Option {
  value: string;
  label: string;
}

/** Países por nombre y monedas como "EUR · euro", en el idioma de la UI. */
function localizedOptions(locale: string): { countries: Option[]; currencies: Option[] } {
  const regions = new Intl.DisplayNames([locale], { type: 'region' });
  const currencies = new Intl.DisplayNames([locale], { type: 'currency' });
  return {
    countries: COUNTRIES.map(({ code }) => ({ value: code, label: regions.of(code) ?? code })).sort(
      (a, b) => a.label.localeCompare(b.label, locale),
    ),
    currencies: CURRENCIES.map((code) => ({
      value: code,
      label: `${code} · ${currencies.of(code)}`,
    })),
  };
}

export function Step1Business({
  value,
  onChange,
  locale,
  error,
}: {
  value: BasicsState;
  onChange: (v: BasicsState) => void;
  locale: Locale;
  error: string | null;
}) {
  const t = useTranslations('onboarding.step1');
  const tc = useTranslations('onboarding.categories');
  const set = (patch: Partial<BasicsState>) => onChange({ ...value, ...patch });

  // Los nombres dependen del ICU de cada entorno: armarlos solo en el navegador evita
  // que servidor y cliente no coincidan. Mientras, se muestra el código elegido.
  const [options, setOptions] = useState<ReturnType<typeof localizedOptions> | null>(null);
  useEffect(() => setOptions(localizedOptions(locale)), [locale]);
  const countries = options?.countries ?? [{ value: value.country, label: value.country }];
  const currencies = options?.currencies ?? [{ value: value.currency, label: value.currency }];
  const timezones = countryByCode(value.country)?.timezones ?? [];

  // Al cambiar de país, deriva tz + moneda por defecto (ambos siguen ajustables).
  function onCountry(code: string) {
    const c = countryByCode(code);
    set({
      country: code,
      timezone: c?.timezones[0] ?? value.timezone,
      currency: c?.currency ?? value.currency,
    });
  }

  return (
    <div>
      <h1 className="text-ink text-2xl font-bold tracking-tight">{t('title')}</h1>
      <p className="text-ink-secondary text-small mt-1 mb-6">{t('subtitle')}</p>

      <div className="flex flex-col gap-4">
        <Field
          label={t('name')}
          error={error === 'nameRequired' ? t('errors.nameRequired') : undefined}
        >
          <Input
            value={value.name}
            placeholder={t('namePlaceholder')}
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>

        <Field
          label={t('ownerName')}
          hint={t('ownerHint')}
          error={error === 'ownerRequired' ? t('errors.ownerRequired') : undefined}
        >
          <Input
            value={value.ownerName}
            placeholder={t('ownerPlaceholder')}
            onChange={(e) => set({ ownerName: e.target.value })}
          />
        </Field>

        <Field label={t('category')}>
          <Select
            value={value.category}
            onChange={(e) => set({ category: e.target.value as CategoryKey })}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {tc(c)}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t('country')}>
          <Select value={value.country} onChange={(e) => onCountry(e.target.value)}>
            {countries.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={t('timezone')}>
            <Select value={value.timezone} onChange={(e) => set({ timezone: e.target.value })}>
              {[...new Set([value.timezone, ...timezones])].map((tz) => (
                <option key={tz} value={tz}>
                  {tzLabel(tz)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('currency')}>
            <Select value={value.currency} onChange={(e) => set({ currency: e.target.value })}>
              {currencies.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </div>
    </div>
  );
}
