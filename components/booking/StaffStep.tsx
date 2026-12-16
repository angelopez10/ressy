'use client';

import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { BookingLocationDTO, BookingStaffDTO } from '@/lib/booking/types';
import { Segmented } from '@/components/ui/Segmented';
import { OptionRow } from './OptionRow';

/** Valor de "todas las sucursales" en el selector; el resto del flujo usa `null`. */
const ALL = 'all';

interface Props {
  staff: BookingStaffDTO[];
  onSelect: (staffMemberId: string | null) => void;
  /** Vacío = negocio de una sola sede: no se muestra el selector. */
  locations: BookingLocationDTO[];
  locationId: string | null;
  onSelectLocation: (id: string | null) => void;
}

/** Paso 2: elegir profesional. `null` = cualquiera. */
export function StaffStep({ staff, onSelect, locations, locationId, onSelectLocation }: Props) {
  const t = useTranslations('booking.staff');

  return (
    <>
      {/* Sucursal: filtra la lista de profesionales de abajo. Va acá y no en un
          paso propio para no alargar el flujo — elegir sede es elegir con quién,
          no un trámite aparte. */}
      {locations.length > 0 && (
        <div className="mb-4">
          <p className="text-ink-secondary mb-2 text-sm">{t('location')}</p>
          <Segmented
            label={t('location')}
            value={locationId ?? ALL}
            onChange={(id) => onSelectLocation(id === ALL ? null : id)}
            options={[
              { value: ALL, label: t('allLocations') },
              ...locations.map((l) => ({ value: l.id, label: l.name })),
            ]}
          />
        </div>
      )}

      <ul>
        <OptionRow
          title={t('any')}
          detail={t('anyHint')}
          leading={
            <Avatar>
              <Users className="size-5" aria-hidden="true" />
            </Avatar>
          }
          onClick={() => onSelect(null)}
        />
        {staff.map((s) => (
          <OptionRow
            key={s.id}
            title={s.name}
            detail={s.role ?? undefined}
            leading={
              <Avatar>
                {s.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.avatarUrl} alt="" className="size-full object-cover" />
                ) : (
                  <span aria-hidden="true">{s.name.charAt(0)}</span>
                )}
              </Avatar>
            }
            onClick={() => onSelect(s.id)}
          />
        ))}
      </ul>
    </>
  );
}

function Avatar({ children }: { children: React.ReactNode }) {
  return (
    <span className="bg-surface-alt text-ink flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold">
      {children}
    </span>
  );
}
