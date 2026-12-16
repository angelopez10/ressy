'use client';

import { useTranslations } from 'next-intl';
import { Calendar, CalendarCheck, CalendarX } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { disconnectGoogle } from '@/lib/dashboard/calendar.actions';
import { useRouter } from '@/lib/i18n/navigation';
import { useToast } from '@/components/ui/Toast';

export type GoogleStatus = 'connected' | 'error' | null;

/**
 * Conectar / desconectar el Google Calendar de UN profesional.
 *
 * El connect es una navegación real (no fetch): el OAuth de Google necesita un
 * redirect de nivel de documento. La ruta valida sesión, rol y plan antes de
 * mandar a Google — el href por sí solo no autoriza nada.
 */
export function GoogleCalendarButton({
  staffMemberId,
  status,
  email,
  locale,
}: {
  staffMemberId: string;
  status: GoogleStatus;
  email: string | null;
  locale: string;
}) {
  const t = useTranslations('dashboard.team.google');
  const router = useRouter();
  const { toast } = useToast();

  if (status === 'connected') {
    return (
      <div className="flex items-center justify-between gap-2">
        <span className="text-success inline-flex min-w-0 items-center gap-1.5 text-xs">
          <CalendarCheck className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{email ?? t('connected')}</span>
        </span>
        <button
          type="button"
          className="text-ink-tertiary hover:text-warning shrink-0 text-xs font-semibold hover:underline"
          onClick={async () => {
            const res = await disconnectGoogle(staffMemberId);
            if (res.ok) {
              toast(t('disconnected'));
              router.refresh();
            } else toast(t('error'), 'error');
          }}
        >
          {t('disconnect')}
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2">
      {status === 'error' && (
        <span className="text-warning inline-flex items-center gap-1.5 text-xs">
          <CalendarX className="size-3.5 shrink-0" aria-hidden="true" />
          {t('reconnect')}
        </span>
      )}
      <Button variant="secondary" size="sm" className="ml-auto" asChild>
        {/* Ruta de API, no del router de next-intl: es un redirect a Google. */}
        <a href={`/api/calendar/google/connect?staff=${staffMemberId}&locale=${locale}`}>
          <Calendar aria-hidden="true" />
          {t('connect')}
        </a>
      </Button>
    </div>
  );
}
