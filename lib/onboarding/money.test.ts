import { describe, expect, it } from 'vitest';
import { fromMinorUnits, toMinorUnits } from './money';

describe('onboarding/money', () => {
  it('respeta los decimales de cada moneda', () => {
    expect(toMinorUnits('25', 'USD')).toBe(2500);
    expect(toMinorUnits('12,50', 'EUR')).toBe(1250);
    expect(toMinorUnits('12000', 'CLP')).toBe(12000);
    expect(toMinorUnits('1500', 'JPY')).toBe(1500);
    expect(toMinorUnits('1.250', 'KWD')).toBe(1250);
  });

  it('ida y vuelta no cambia el monto', () => {
    for (const [minor, currency] of [
      [1205, 'USD'],
      [18000, 'CLP'],
      [1250, 'KWD'],
    ] as const) {
      expect(toMinorUnits(fromMinorUnits(minor, currency), currency)).toBe(minor);
    }
  });
});
