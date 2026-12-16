import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';
import { COUNTRIES, CURRENCIES, TIMEZONES, countryByCode, locationFromTimezone } from './countries';

describe('onboarding/countries', () => {
  it('toda zona ofrecida es válida para el motor (Luxon)', () => {
    const invalid = TIMEZONES.filter((tz) => !DateTime.now().setZone(tz).isValid);
    expect(invalid).toEqual([]);
  });

  it('toda moneda la puede formatear Intl', () => {
    const known = new Set(Intl.supportedValuesOf('currency'));
    expect(CURRENCIES.filter((c) => !known.has(c))).toEqual([]);
  });

  it('la zona por defecto es la de la mayoría de la población', () => {
    expect(countryByCode('US')?.timezones[0]).toBe('America/New_York');
    expect(countryByCode('CA')?.timezones[0]).toBe('America/Toronto');
    expect(countryByCode('BR')?.timezones[0]).toBe('America/Sao_Paulo');
    expect(countryByCode('AU')?.timezones[0]).toBe('Australia/Sydney');
    expect(countryByCode('ES')?.timezones[0]).toBe('Europe/Madrid');
  });

  it('no ofrece países donde Paddle no puede cobrar', () => {
    const blocked = ['CU', 'IR', 'KP', 'RU', 'SY', 'VE', 'BY', 'NI'];
    expect(COUNTRIES.filter((c) => blocked.includes(c.code))).toEqual([]);
  });

  it('detecta el país desde la zona del navegador, incluso con nombre antiguo', () => {
    expect(locationFromTimezone('America/Los_Angeles')?.country.code).toBe('US');
    expect(locationFromTimezone('Asia/Calcutta')).toMatchObject({
      timezone: 'Asia/Kolkata',
      country: { code: 'IN', currency: 'INR' },
    });
    expect(locationFromTimezone('America/Havana')).toBeNull();
    expect(locationFromTimezone('UTC')).toBeNull();
  });
});
