import { useTranslations } from 'next-intl';
import { formatPlanPrice } from '@/lib/plans/config';
import { cn } from '@/lib/utils';
import { SectionHeading } from './SectionHeading';

type Feature = { title: string; body: string };

// Ocupación de muestra de lunes a sábado, en %.
const SAMPLE_WEEK = [45, 60, 55, 80, 100, 90];
const SAMPLE_REVENUE = 2_480;

/**
 * Funciones. Cuatro se muestran funcionando, en paneles de tamaño y color
 * distintos según su peso: primero las dos que evitan los no-shows. Equipo y
 * clientes van en texto: la agenda del hero ya los muestra.
 */
export function Features() {
  const t = useTranslations('marketing.features');
  const [reminders, calendar, page, team, clients, numbers] = t.raw('items') as Feature[];

  return (
    <section id="features" className="container-page scroll-mt-16 pb-20 sm:pb-28">
      <div className="border-border border-t pt-20 sm:pt-28">
        <SectionHeading title={t('title')} className="max-w-[22ch]" />

        <div className="mt-12 grid grid-cols-1 gap-x-6 gap-y-14 sm:mt-16 lg:grid-cols-5">
          <FeatureWithDemo
            feature={reminders}
            className="lg:col-span-3"
            panelClassName="bg-accent-hover"
          >
            <ReminderDemo />
          </FeatureWithDemo>
          <FeatureWithDemo
            feature={calendar}
            className="lg:col-span-2"
            panelClassName="bg-[color-mix(in_srgb,var(--color-accent)_14%,var(--color-surface))]"
          >
            <CalendarDemo />
          </FeatureWithDemo>
          <FeatureWithDemo feature={page} className="lg:col-span-2" panelClassName="bg-surface-alt">
            <PageDemo />
          </FeatureWithDemo>
          <FeatureWithDemo feature={numbers} className="lg:col-span-3" panelClassName="bg-ink">
            <NumbersDemo />
          </FeatureWithDemo>
        </div>

        <dl className="mt-14 grid gap-x-6 sm:grid-cols-2">
          {[team, clients].map((item) =>
            item ? (
              <div key={item.title} className="border-border border-t py-6">
                <dt className="text-h3 text-ink">{item.title}</dt>
                <dd className="text-ink-secondary mt-1.5 max-w-[46ch] text-pretty">{item.body}</dd>
              </div>
            ) : null,
          )}
        </dl>
      </div>
    </section>
  );
}

function FeatureWithDemo({
  feature,
  className,
  panelClassName,
  children,
}: {
  feature: Feature | undefined;
  className?: string;
  panelClassName: string;
  children: React.ReactNode;
}) {
  if (!feature) return null;
  return (
    <div className={cn('flex flex-col', className)}>
      <div
        aria-hidden="true"
        className={cn(
          'rounded-card flex min-h-80 flex-1 items-center justify-center overflow-hidden p-6 sm:min-h-96 sm:p-10',
          panelClassName,
        )}
      >
        {children}
      </div>
      <h3 className="text-h3 text-ink mt-6">{feature.title}</h3>
      <p className="text-ink-secondary mt-1.5 max-w-[46ch] text-pretty">{feature.body}</p>
    </div>
  );
}

/** Tres negocios, tres páginas: la misma estructura con otra cara. */
function PageDemo() {
  const t = useTranslations('marketing.hero.agenda.verticals');
  const pages = [
    { name: t('spa.business'), className: 'bg-accent-hover text-accent-foreground' },
    { name: t('tattoo.business'), className: 'bg-ink text-surface -mt-3 ml-6' },
    {
      name: t('clinic.business'),
      className: 'bg-surface text-ink border-border -mt-3 ml-12 border',
    },
  ];

  return (
    <div className="w-full max-w-sm">
      {pages.map((page) => (
        <div
          key={page.name}
          className={cn(
            'scroll-in rounded-card relative flex items-center gap-3.5 px-5 pt-5 pb-8',
            page.className,
          )}
        >
          <span className="bg-surface text-ink border-border rounded-input flex size-11 shrink-0 items-center justify-center border text-lg font-bold">
            {page.name.charAt(0)}
          </span>
          <span className="truncate text-xl font-semibold tracking-tight">{page.name}</span>
        </div>
      ))}
    </div>
  );
}

function NumbersDemo() {
  const t = useTranslations('marketing.features.demo');
  const days = t.raw('days') as string[];

  return (
    <div className="text-surface flex w-full flex-col gap-8">
      <p>
        <span className="block text-white/75">{t('revenue')}</span>
        <span className="text-5xl leading-tight font-semibold tracking-tight sm:text-6xl">
          {formatPlanPrice(SAMPLE_REVENUE)}
        </span>
      </p>
      <div>
        <div className="flex h-36 items-end gap-1.5 sm:gap-2.5">
          {SAMPLE_WEEK.map((value, i) => (
            <span
              key={days[i]}
              className={cn(
                'scroll-in flex-1 origin-bottom rounded-[5px]',
                value === 100 ? 'bg-accent' : 'bg-white/20',
              )}
              style={{ height: `${value}%` }}
            />
          ))}
        </div>
        <div className="mt-2 flex gap-1.5 text-center text-sm text-white/75 sm:gap-2.5">
          {days.map((day) => (
            <span key={day} className="flex-1">
              {day}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Calca el mensaje real (`waReminder` en lib/notifications/copy.ts): texto y link. */
function ReminderDemo() {
  const t = useTranslations('marketing.features.demo');
  const how = useTranslations('marketing.how.demo');

  return (
    <div className="scroll-in bg-surface text-ink w-full max-w-md rounded-2xl rounded-tl-[4px] p-4 leading-snug sm:p-6 sm:text-lg">
      <p>
        ⏰ <strong className="font-semibold">{t('reminder')}</strong> · {t('reminderFrom')}
      </p>
      <p className="mt-3">📅 {t('reminderWhen')}</p>
      <p>💇 {t('reminderWhat')}</p>
      <p className="mt-3">
        {t('reminderCant')}{' '}
        <span className="text-accent-hover underline">
          getressy.com/
          <wbr />
          {how('slug')}/…
        </span>
      </p>
      <p className="text-ink-secondary mt-1 text-right text-xs">10:30</p>
    </div>
  );
}

/** Un tramo del día: lo que viene de Google ocupa la hora igual que una reserva. */
function CalendarDemo() {
  const t = useTranslations('marketing.features.demo');
  const rows = [
    {
      time: '12:00',
      title: t('personal'),
      detail: 'Google Calendar',
      className: 'bg-ink text-surface',
    },
    {
      time: '13:00',
      title: t('service'),
      detail: t('bookedOn'),
      className: 'bg-accent-hover text-accent-foreground',
    },
    { time: '14:00', title: t('free'), detail: null, className: 'text-ink-secondary' },
  ];

  return (
    <div className="scroll-in bg-surface rounded-card w-full max-w-sm px-5 py-2">
      {rows.map((row) => (
        <div key={row.time} className="border-border flex gap-4 border-t py-2 first:border-t-0">
          <span className="text-ink-secondary w-11 shrink-0 pt-2 text-sm">{row.time}</span>
          <div
            className={cn('min-h-16 flex-1 rounded-[5px] px-3 py-2 leading-snug', row.className)}
          >
            <p className="font-semibold">{row.title}</p>
            {row.detail ? <p className="text-sm">{row.detail}</p> : null}
          </div>
        </div>
      ))}
    </div>
  );
}
