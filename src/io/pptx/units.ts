/**
 * Unit conversions between SlideCraft slide pixels and PowerPoint units.
 * We map 144 slide px to 1 inch, so a 1920×1080 deck is exactly PowerPoint's 13.333×7.5 in
 * widescreen slide, and 1 px = 0.5 pt.
 */
export const PX_PER_INCH = 144;
export const EMU_PER_INCH = 914400;
export const EMU_PER_PX = EMU_PER_INCH / PX_PER_INCH; // 6350

export const pxToInch = (px: number) => px / PX_PER_INCH;
export const pxToPt = (px: number) => (px * 72) / PX_PER_INCH;
export const ptToPx = (pt: number) => (pt * PX_PER_INCH) / 72;
export const emuToPx = (emu: number) => emu / EMU_PER_PX;

/** '#7c3aed' → '7C3AED'. Returns undefined for transparent / unparseable colours. */
export function toHex6(color: string | undefined): string | undefined {
  if (!color || color === 'transparent' || color === 'none') return undefined;
  const c = color.trim();
  let m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) return m[1].toUpperCase();
  m = /^#([0-9a-f]{3})$/i.exec(c);
  if (m) return m[1].split('').map((ch) => ch + ch).join('').toUpperCase();
  const rgb = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(c);
  if (rgb) return [rgb[1], rgb[2], rgb[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase();
  return undefined;
}
