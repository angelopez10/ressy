import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { generateApiKey, hashApiKey, KEY_PREFIX } from './auth';
import { signPayload } from './webhooks';

/**
 * La API pública es la superficie con la que un tercero opera sobre los datos de
 * un negocio: las dos garantías que se testean acá son las que la sostienen —
 * la clave no es recuperable desde la DB, y el receptor puede probar que un
 * webhook salió de Ressy.
 */
describe('API keys', () => {
  it('la clave lleva el prefijo público y un cuerpo aleatorio largo', () => {
    const { key, prefix } = generateApiKey();
    expect(key.startsWith(KEY_PREFIX)).toBe(true);
    expect(key.length).toBeGreaterThan(KEY_PREFIX.length + 24);
    // El prefijo guardado alcanza para reconocerla, no para reconstruirla.
    expect(key.startsWith(prefix)).toBe(true);
    expect(prefix.length).toBeLessThan(key.length);
  });

  it('dos claves seguidas nunca coinciden', () => {
    expect(generateApiKey().key).not.toBe(generateApiKey().key);
  });

  it('el hash es estable y no revela la clave', () => {
    const { key, hash } = generateApiKey();
    expect(hashApiKey(key)).toBe(hash);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(key);
  });

  it('un hash distinto no valida otra clave', () => {
    const a = generateApiKey();
    const b = generateApiKey();
    expect(a.hash).not.toBe(b.hash);
  });
});

describe('firma de webhooks salientes', () => {
  const secret = 'whsec_test';
  const body = JSON.stringify({ event: 'booking.created', data: { id: 'abc' } });
  const timestamp = '1754179200';

  it('el receptor puede recomputar la firma con secret + timestamp + body', () => {
    const expected = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
    expect(signPayload(secret, timestamp, body)).toBe(expected);
  });

  it('cambiar el body invalida la firma (no se puede alterar el payload)', () => {
    const original = signPayload(secret, timestamp, body);
    const tampered = signPayload(secret, timestamp, body.replace('abc', 'xyz'));
    expect(tampered).not.toBe(original);
  });

  it('cambiar el timestamp invalida la firma (no se puede replayear)', () => {
    expect(signPayload(secret, '1754179201', body)).not.toBe(signPayload(secret, timestamp, body));
  });

  it('otro secret produce otra firma', () => {
    expect(signPayload('whsec_other', timestamp, body)).not.toBe(signPayload(secret, timestamp, body));
  });
});
