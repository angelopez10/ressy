import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

/** Margen para relojes desfasados. Un reintento repetido lo frena además el dedup por evento. */
const TOLERANCE_SECONDS = 300;

/**
 * Verifica `Paddle-Signature: ts=…;h1=…`: HMAC-SHA256 de `ts:cuerpo-crudo`. Puede
 * traer varios `h1` mientras se rota el secreto; basta con que uno coincida.
 */
export function verifyPaddleSignature(
  header: string | null,
  rawBody: string,
  secret: string,
  now: Date = new Date(),
): boolean {
  if (!header) return false;

  const parts = header.split(';').map((part) => {
    const [key = '', value = ''] = part.split('=');
    return { key: key.trim(), value: value.trim() };
  });
  const ts = parts.find((p) => p.key === 'ts')?.value ?? '';
  if (!/^\d+$/.test(ts)) return false;
  if (Math.abs(now.getTime() / 1000 - Number(ts)) > TOLERANCE_SECONDS) return false;

  const expected = createHmac('sha256', secret).update(`${ts}:${rawBody}`).digest();
  return parts
    .filter((p) => p.key === 'h1')
    .some((p) => {
      const received = Buffer.from(p.value, 'hex');
      return received.length === expected.length && timingSafeEqual(received, expected);
    });
}
