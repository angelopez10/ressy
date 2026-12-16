/**
 * Formato y vocabulario visual del panel de admin.
 *
 * Los colores de estado y salud vienen del mockup del Super Admin y se apoyan
 * en los tokens de Ressy (CLAUDE.md §5). Los planes usan una paleta propia de
 * categoría —igual que el mockup— porque acá sirven para distinguir de un
 * vistazo, no para expresar la marca.
 *
 * Panel interno ⇒ textos en inglés y sin i18n (CLAUDE.md §6).
 * Las claves de estado y salud están en español porque las devuelven las RPC de SQL.
 */

import type { BusinessState, Health } from './shared';

export const STATE_LABEL: Record<BusinessState, string> = {
  activo: 'Active',
  trial: 'Trial',
  gracia: 'Past due',
  free: 'Free',
  cancelado: 'Cancelled',
  suspendido: 'Suspended',
};

export const STATE_COLOR: Record<BusinessState, string> = {
  activo: '#008A05',
  trial: '#348D83',
  gracia: '#B45309',
  free: '#6A6A6A',
  cancelado: '#C13515',
  suspendido: '#C13515',
};

export const HEALTH_LABEL: Record<Health, string> = {
  sano: 'Healthy',
  riesgo: 'At risk',
  inactivo: 'Inactive',
};

export const HEALTH_COLOR: Record<Health, string> = {
  sano: '#008A05',
  riesgo: '#B45309',
  inactivo: '#B0B0B0',
};

export const PLAN_COLOR: Record<string, string> = {
  free: '#6A6A6A',
  solo: '#3B6FB0',
  team: '#6D4AB0',
  studio: '#B08A00',
};

export const PLAN_LABEL: Record<string, string> = {
  free: 'Free',
  solo: 'Solo',
  team: 'Team',
  studio: 'Studio',
};

/** Estilo de píldora tintada sobre su propio color (patrón del mockup). */
export function pill(color: string): React.CSSProperties {
  return { color, backgroundColor: `${color}18` };
}

export function usd(amount: number): string {
  return new Intl.NumberFormat('en', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function pct(value: number, total: number): string {
  if (!total) return '0%';
  return `${Math.round((value / total) * 100)}%`;
}

const dateFmt = new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('en', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return dateFmt.format(new Date(iso));
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return dateTimeFmt.format(new Date(iso));
}

/** "2h ago", "yesterday", "12d ago". Para la columna de última actividad. */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '—';
  const diffMs = Date.now() - new Date(iso).getTime();
  if (diffMs < 0) return 'in the future';
  const min = Math.floor(diffMs / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return months < 12 ? `${months}mo ago` : `${Math.floor(months / 12)}y ago`;
}

/** Etiquetas legibles de las acciones del audit log. */
export const ACTION_LABEL: Record<string, string> = {
  'admin.step_up': 'Opened the panel',
  'admin.step_up_failed': 'Wrong access code',
  'admin.sign_out': 'Signed out of the panel',
  'impersonate.start': 'Started impersonating',
  'impersonate.end': 'Stopped impersonating',
  'trial.extend': 'Extended the trial',
  'plan.change': 'Changed the plan',
  'business.suspend': 'Suspended the account',
  'business.unsuspend': 'Reactivated the account',
  'subscription.cancel': 'Cancelled the subscription',
  'admin.grant': 'Granted admin access',
  'admin.revoke': 'Revoked admin access',
};

/** Acciones que cambian algo. Se marcan distinto del simple "entró y miró". */
export const SENSITIVE_ACTIONS = new Set([
  'impersonate.start',
  'trial.extend',
  'plan.change',
  'business.suspend',
  'business.unsuspend',
  'subscription.cancel',
  'admin.grant',
  'admin.revoke',
]);
