import type { ShapeKind } from '../../model/types';
import { Page, type Box } from './builder';

/** Two soft, see-through circles in opposite corners (uses fill transparency). */
export function blobs(p: Page, a = p.c.accent1, b = p.c.accent2) {
  const { landscape } = p.ctx;
  const big = landscape ? 0.42 : 0.7;
  p.shape('ellipse', [1 - big * 0.62, -big * 0.35 * (landscape ? 1.6 : 1), big, big], a, { square: true, fillOpacity: 0.18, name: 'Decor blob' });
  p.shape('ellipse', [-big * 0.38, landscape ? 0.62 : 0.78, big * 0.8, big * 0.8], b, { square: true, fillOpacity: 0.16, name: 'Decor blob' });
}

/** A thin accent bar under a heading. */
export const accentBar = (p: Page, x: number, y: number, w = 0.08, color = p.c.accent1) => p.shape('rect', [x, y, w, 0.006 * (p.ctx.portrait ? 0.8 : 1.2)], color, { name: 'Decor accent' });

/** A round badge with big text (e.g. "50% OFF"). */
export function badge(p: Page, text: string, box: Box, fill = p.c.accent2, color = '#ffffff', kind: ShapeKind = 'ellipse') {
  return p.shape(kind, box, fill, { square: true, text, textOpts: { size: 90, color, font: 'heading', lh: 1 }, name: 'Badge', shadow: true });
}

/** Rows of "icon  text" lines (date, time, place…). */
export function infoRows(p: Page, rows: [string, string][], [x, y, w, h]: Box, o: { size?: number; color?: string; align?: 'left' | 'center' } = {}) {
  const rh = h / rows.length;
  rows.forEach(([icon, text], i) => p.text('Info', `${icon}  ${text}`, [x, y + i * rh, w, rh * 0.9], { size: o.size ?? 34, color: o.color ?? p.sub, align: o.align ?? 'left', valign: 'middle' }));
}

export interface HeroOpts {
  kicker?: string;
  title: string;
  sub?: string;
  cta?: string;
  /** Photo frame shape, or false for text only. */
  photo?: ShapeKind | false;
  align?: 'left' | 'center';
  titleSize?: number;
}

/**
 * The workhorse layout: kicker, big title, subtitle, button and an optional photo frame,
 * arranged for banners, landscape, square and portrait pages.
 */
export function hero(p: Page, o: HeroOpts) {
  const { wide, landscape, portrait } = p.ctx;
  const ts = o.titleSize ?? 130;
  if (wide) {
    if (o.photo) p.frame([0.66, 0.12, 0.27, 0.76], o.photo);
    const w = o.photo ? 0.56 : 0.86;
    const x = o.photo ? 0.05 : 0.07;
    const center = !o.photo && o.align === 'center';
    if (o.kicker) p.text('Kicker', o.kicker, [x, 0.12, w, 0.14], { size: 60, bold: true, ls: 4, color: p.accent, upper: true, align: center ? 'center' : 'left' });
    p.title(o.title, [x, 0.27, w, 0.42], { size: ts * 1.6, valign: 'middle', align: center ? 'center' : 'left' });
    if (o.sub) p.text('Subtitle', o.sub, [x, 0.7, w, 0.18], { size: 60, color: p.sub, align: center ? 'center' : 'left' });
    return;
  }
  if (landscape) {
    const tw = o.photo ? 0.44 : 0.8;
    const x = o.photo ? 0.07 : 0.1;
    const align = !o.photo && o.align === 'center' ? 'center' : 'left';
    if (o.photo) p.frame([0.55, 0.1, 0.38, 0.8], o.photo);
    if (o.kicker) p.text('Kicker', o.kicker, [x, 0.14, tw, 0.08], { size: 34, bold: true, ls: 4, color: p.accent, upper: true, align });
    p.title(o.title, [x, 0.23, tw, 0.36], { size: ts, valign: 'middle', align });
    if (o.sub) p.text('Subtitle', o.sub, [x, 0.6, tw, 0.15], { size: 38, align });
    if (o.cta) p.button(o.cta, [align === 'center' ? 0.5 - 0.13 : x, 0.79, 0.26, 0.1]);
    return;
  }
  // square & portrait
  const align = o.align ?? 'center';
  const x = 0.09;
  const w = 0.82;
  let y = portrait ? 0.14 : 0.14;
  if (o.photo) {
    const ph = portrait ? 0.42 : 0.38;
    p.frame([0.08, 0.06, 0.84, ph], o.photo);
    y = 0.06 + ph + 0.04;
  }
  const room = (o.cta ? 0.86 : 0.94) - y;
  if (o.kicker) {
    p.text('Kicker', o.kicker, [x, y, w, room * 0.12], { size: 38, bold: true, ls: 4, color: p.accent, upper: true, align, valign: 'bottom' });
    y += room * 0.13;
  }
  p.title(o.title, [x, y, w, room * (o.sub ? 0.5 : 0.75)], { size: ts, valign: 'middle', align });
  y += room * (o.sub ? 0.52 : 0.78);
  if (o.sub) p.text('Subtitle', o.sub, [x, y, w, room * 0.3], { size: 40, align });
  if (o.cta) p.button(o.cta, [0.5 - 0.2, 0.87, 0.4, portrait ? 0.06 : 0.08]);
}

/** Small brand line ("yourbrand.com") along the bottom. */
export const footerNote = (p: Page, text: string, align: 'left' | 'center' | 'right' = 'center') =>
  p.text('Footer', text, [0.07, p.ctx.portrait ? 0.945 : 0.92, 0.86, p.ctx.portrait ? 0.035 : 0.06], { size: 24, color: p.sub, align, opacity: 0.85, valign: 'middle' });

/** "★★★★★" rating line. */
export const stars = (p: Page, box: Box, n = 5, align: 'left' | 'center' = 'center') => p.text('Rating', '★'.repeat(n), box, { size: 60, color: '#f59e0b', align, valign: 'middle' });

/** Numbered circle + text, used by lists of steps or tips. */
export function numbered(p: Page, items: string[], [x, y, w, h]: Box, o: { size?: number } = {}) {
  const rh = h / items.length;
  const d = Math.min(rh * 0.7 * p.ctx.H, w * 0.16 * p.ctx.W) / p.ctx.W;
  items.forEach((t, i) => {
    const cy = y + i * rh + rh * 0.15;
    p.shape('ellipse', [x, cy, d, d], [p.c.accent1, p.c.accent2, p.c.accent3, p.c.accent4][i % 4], { square: true, text: String(i + 1), textOpts: { size: 40, font: 'heading' }, name: 'Number' });
    p.text('Item', t, [x + d + 0.03, y + i * rh, w - d - 0.03, rh * 0.95], { size: o.size ?? 38, valign: 'middle' });
  });
}
