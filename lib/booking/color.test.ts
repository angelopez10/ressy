import { describe, expect, it } from 'vitest';
import { needsLightText } from './color';

describe('needsLightText', () => {
  it('usa texto blanco sobre el teal de Ressy y sobre colores oscuros', () => {
    expect(needsLightText('#348D83')).toBe(true);
    expect(needsLightText('#222222')).toBe(true);
  });

  it('usa texto oscuro sobre colores claros', () => {
    expect(needsLightText('#FFE27A')).toBe(false);
    expect(needsLightText('#ffffff')).toBe(false);
  });

  it('no falla con un valor que no es hex', () => {
    expect(needsLightText('teal')).toBe(true);
  });
});
