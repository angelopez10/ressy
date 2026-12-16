/** Luminancia relativa de un hex `#rrggbb` (WCAG 2). */
function luminance(hex: string): number {
  const channel = (offset: number) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/**
 * ¿El texto grande sobre este color de marca va en blanco? El negocio elige
 * cualquier color, así que un amarillo pálido necesita texto oscuro. Umbral 3:1,
 * el de WCAG para texto grande: es solo para el nombre del negocio.
 */
export function needsLightText(hex: string): boolean {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return true;
  return 1.05 / (luminance(hex) + 0.05) >= 3;
}
