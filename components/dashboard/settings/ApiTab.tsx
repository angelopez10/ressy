'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { Copy, KeyRound, Plus, Trash2, Webhook } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { PlanFeatureHint } from '@/components/dashboard/PlanFeatureHint';
import { useRouter } from '@/lib/i18n/navigation';
import {
  createApiKey,
  createWebhookEndpoint,
  deleteWebhookEndpoint,
  revokeApiKey,
} from '@/lib/dashboard/api.actions';

export interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface WebhookRow {
  id: string;
  url: string;
  events: string[];
  lastError: string | null;
}

const EVENTS = [
  'booking.created',
  'booking.rescheduled',
  'booking.cancelled',
  'booking.completed',
] as const;

/**
 * API y webhooks (Studio). La clave y el secret se muestran UNA vez, en un
 * bloque destacado que el negocio tiene que copiar antes de irse: no hay forma
 * de recuperarlos después, y decirlo claro en ese momento evita el ticket de
 * soporte de "perdí mi clave".
 */
export function ApiTab({
  canUse,
  keys,
  webhooks,
}: {
  canUse: boolean;
  keys: ApiKeyRow[];
  webhooks: WebhookRow[];
}) {
  const t = useTranslations('dashboard.settings.api');
  const { toast } = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();

  const [keyName, setKeyName] = useState('');
  const [freshSecret, setFreshSecret] = useState<{ label: string; value: string } | null>(null);
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState<string[]>(['booking.created']);

  if (!canUse) {
    return (
      <Card className="flex flex-col gap-3 p-6">
        <div className="text-ink font-semibold">{t('title')}</div>
        <p className="text-ink-secondary text-sm">{t('subtitle')}</p>
        <PlanFeatureHint feature="apiWebhooks" />
      </Card>
    );
  }

  function run(fn: () => Promise<{ ok: boolean; error?: string; key?: string; secret?: string }>, label: string) {
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        toast(t(`errors.${res.error ?? 'generic'}`), 'error');
        return;
      }
      const value = res.key ?? res.secret;
      if (value) setFreshSecret({ label, value });
      setKeyName('');
      setUrl('');
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {freshSecret && (
        <Card className="border-accent bg-accent-soft flex flex-col gap-2 border-2 p-5">
          <div className="text-ink text-sm font-bold">{freshSecret.label}</div>
          <p className="text-ink-secondary text-xs">{t('copyNow')}</p>
          <div className="flex items-center gap-2">
            <code className="bg-surface border-border text-ink flex-1 overflow-x-auto rounded-lg border px-3 py-2 font-mono text-xs">
              {freshSecret.value}
            </code>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void navigator.clipboard.writeText(freshSecret.value);
                toast(t('copied'));
              }}
            >
              <Copy aria-hidden="true" />
            </Button>
          </div>
          <button
            type="button"
            className="text-ink-tertiary self-start text-xs font-semibold hover:underline"
            onClick={() => setFreshSecret(null)}
          >
            {t('dismiss')}
          </button>
        </Card>
      )}

      {/* API keys */}
      <Card className="flex flex-col gap-4 p-6">
        <div className="flex items-start gap-3">
          <KeyRound className="text-accent mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <div className="text-ink font-semibold">{t('keys.title')}</div>
            <p className="text-ink-secondary text-sm">{t('keys.subtitle')}</p>
          </div>
        </div>

        {keys.length > 0 && (
          <ul className="flex flex-col gap-2">
            {keys.map((k) => (
              <li key={k.id} className="border-border flex items-center gap-3 rounded-lg border p-3">
                <div className="min-w-0 flex-1">
                  <div className="text-ink truncate text-sm font-medium">{k.name}</div>
                  <code className="text-ink-tertiary font-mono text-xs">{k.prefix}…</code>
                </div>
                <Badge tone={k.lastUsedAt ? 'success' : 'neutral'}>
                  {k.lastUsedAt ? t('keys.used') : t('keys.unused')}
                </Badge>
                <button
                  type="button"
                  className="text-ink-tertiary hover:text-warning shrink-0"
                  aria-label={t('keys.revoke')}
                  onClick={() => run(() => revokeApiKey(k.id), '')}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-48 flex-1 flex-col gap-1.5">
            <span className="text-ink-secondary text-sm font-semibold">{t('keys.name')}</span>
            <Input
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder={t('keys.namePlaceholder')}
            />
          </label>
          <Button
            loading={pending}
            disabled={!keyName.trim()}
            onClick={() => run(() => createApiKey(keyName), t('keys.created'))}
          >
            <Plus aria-hidden="true" />
            {t('keys.create')}
          </Button>
        </div>
      </Card>

      {/* Webhooks */}
      <Card className="flex flex-col gap-4 p-6">
        <div className="flex items-start gap-3">
          <Webhook className="text-accent mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <div className="text-ink font-semibold">{t('hooks.title')}</div>
            <p className="text-ink-secondary text-sm">{t('hooks.subtitle')}</p>
          </div>
        </div>

        {webhooks.length > 0 && (
          <ul className="flex flex-col gap-2">
            {webhooks.map((w) => (
              <li key={w.id} className="border-border flex items-center gap-3 rounded-lg border p-3">
                <div className="min-w-0 flex-1">
                  <div className="text-ink truncate text-sm font-medium">{w.url}</div>
                  <div className="text-ink-tertiary text-xs">{w.events.join(', ')}</div>
                  {w.lastError && <div className="text-warning text-xs">{w.lastError}</div>}
                </div>
                <button
                  type="button"
                  className="text-ink-tertiary hover:text-warning shrink-0"
                  aria-label={t('hooks.delete')}
                  onClick={() => run(() => deleteWebhookEndpoint(w.id), '')}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-ink-secondary text-sm font-semibold">{t('hooks.url')}</span>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        </label>

        <div className="flex flex-wrap gap-2">
          {EVENTS.map((ev) => {
            const on = events.includes(ev);
            return (
              <button
                key={ev}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setEvents((prev) => (on ? prev.filter((e) => e !== ev) : [...prev, ev]))
                }
                className={`rounded-full border px-3 py-1.5 font-mono text-xs transition-colors ${
                  on ? 'border-accent bg-accent-soft text-accent' : 'border-border text-ink-secondary'
                }`}
              >
                {ev}
              </button>
            );
          })}
        </div>

        <div>
          <Button
            loading={pending}
            disabled={!url.trim() || events.length === 0}
            onClick={() => run(() => createWebhookEndpoint({ url, events }), t('hooks.created'))}
          >
            <Plus aria-hidden="true" />
            {t('hooks.create')}
          </Button>
        </div>
      </Card>
    </div>
  );
}
