'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { MapPin, Plus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { PlanFeatureHint } from '@/components/dashboard/PlanFeatureHint';
import { useRouter } from '@/lib/i18n/navigation';
import { saveLocation, setLocationActive, type LocationRow } from '@/lib/dashboard/locations.actions';

/**
 * Sucursales (Studio). Los profesionales se asignan a una sede desde Equipo:
 * acá solo se administran las sedes en sí, para no partir el flujo de "quién
 * atiende dónde" en dos pantallas que se contradigan.
 */
export function LocationsCard({ locations, canUse }: { locations: LocationRow[]; canUse: boolean }) {
  const t = useTranslations('dashboard.settings.locations');
  const { toast } = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    start(async () => {
      const res = await fn();
      if (res.ok) {
        setName('');
        setAddress('');
        toast(t('saved'));
        router.refresh();
      } else toast(t(`errors.${res.error ?? 'generic'}`), 'error');
    });
  }

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex items-start gap-3">
        <MapPin className="text-accent mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div>
          <div className="text-ink font-semibold">{t('title')}</div>
          <p className="text-ink-secondary text-sm">{t('subtitle')}</p>
        </div>
      </div>

      {!canUse ? (
        <PlanFeatureHint feature="multiLocation" />
      ) : (
        <>
          {locations.length > 0 && (
            <ul className="flex flex-col gap-2">
              {locations.map((l) => (
                <li
                  key={l.id}
                  className="border-border flex items-center gap-3 rounded-lg border p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-ink truncate text-sm font-medium">{l.name}</div>
                    <div className="text-ink-tertiary truncate text-xs">
                      {l.address ?? t('noAddress')} · {t('staffCount', { count: l.staffCount })}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`shrink-0 text-xs font-semibold hover:underline ${
                      l.isActive ? 'text-success' : 'text-ink-tertiary'
                    }`}
                    onClick={() => run(() => setLocationActive(l.id, !l.isActive))}
                  >
                    {l.isActive ? t('active') : t('hidden')}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-40 flex-1 flex-col gap-1.5">
              <span className="text-ink-secondary text-sm font-semibold">{t('name')}</span>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('namePlaceholder')}
              />
            </label>
            <label className="flex min-w-40 flex-1 flex-col gap-1.5">
              <span className="text-ink-secondary text-sm font-semibold">{t('address')}</span>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} />
            </label>
            <Button
              loading={pending}
              disabled={!name.trim()}
              onClick={() => run(() => saveLocation({ name, address }))}
            >
              <Plus aria-hidden="true" />
              {t('add')}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
