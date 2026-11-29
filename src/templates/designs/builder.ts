/**
 * A small layout kit for design templates (posters, posts, docs, boards, sites…).
 * Boxes are [x, y, w, h] in fractions of the page, so one template works at any size;
 * font sizes are in "1080 px short side" units and scale with the page.
 */
import { uid } from '../../model/factories';
import type {
  AnimationStep,
  Background,
  ChartElement,
  ImageElement,
  LineElement,
  ShapeElement,
  ShapeKind,
  Slide,
  SlideElement,
  TableElement,
  TextElement,
  TextStyle,
} from '../../model/types';
import { fitFontSize } from '../generator';
import type { DesignStyle } from '../styles';

export type Box = [number, number, number, number];

export interface Ctx {
  W: number;
  H: number;
  /** Scale for font sizes and strokes: short side / 1080. */
  k: number;
  s: DesignStyle;
  /** Aspect helpers so templates can switch layouts. */
  portrait: boolean;
  landscape: boolean;
  /** Banners: wider than 2.2:1. */
  wide: boolean;
  /** Long pages (websites, emails): taller than 1.9:1. */
  tall: boolean;
}

export function makeCtx(W: number, H: number, s: DesignStyle): Ctx {
  const a = W / H;
  return { W, H, k: Math.min(W, H) / 1080, s, portrait: a < 0.95, landscape: a > 1.05, wide: a >= 2.2, tall: a <= 1 / 1.9 };
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Plain text → paragraphs ("\n" = new paragraph). */
export const para = (t: string) => t.split('\n').map((l) => `<p>${esc(l)}</p>`).join('');
export const bullets = (items: string[]) => `<ul>${items.map((i) => `<li><p>${esc(i)}</p></li>`).join('')}</ul>`;

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 1;
  const v = parseInt(m[1], 16);
  return (0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255;
}

export function isDarkColor(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const v = parseInt(m[1], 16);
  return (0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255 < 0.55;
}
function bgColor(bg: Background): string {
  if (bg.kind === 'solid') return bg.color;
  if (bg.kind === 'gradient') return bg.stops[Math.floor(bg.stops.length / 2)]?.color ?? '#ffffff';
  if (bg.kind === 'pattern') return bg.bg;
  return '#ffffff';
}

export interface TextOpts {
  size?: number;
  font?: 'heading' | 'body' | 'mono' | (string & {});
  bold?: boolean;
  italic?: boolean;
  color?: string;
  align?: TextStyle['align'];
  valign?: TextStyle['verticalAlign'];
  lh?: number;
  ls?: number;
  upper?: boolean;
  opacity?: number;
  /** `text` is already HTML (bullets, spans). */
  html?: boolean;
  rotation?: number;
  /** Don't shrink to fit (e.g. code, where line breaks matter). */
  noFit?: boolean;
  placeholder?: TextElement['placeholder'];
}

export interface ShapeOpts {
  stroke?: string;
  sw?: number;
  opacity?: number;
  fillOpacity?: number;
  rotation?: number;
  /** Height = width in pixels (circles, badges). */
  square?: boolean;
  shadow?: boolean;
  text?: string;
  textOpts?: TextOpts;
  name?: string;
}

/** One page of a design. */
export class Page {
  els: SlideElement[] = [];
  steps: AnimationStep[] = [];
  readonly background: Background;
  readonly dark: boolean;
  /** Advance automatically after this many ms (video scenes). */
  afterMs?: number;
  /** Palette shortcuts that read well on this page's background. */
  readonly ink: string;
  readonly sub: string;

  constructor(
    readonly ctx: Ctx,
    bg: 'cover' | 'content' | 'section' | Background = 'content',
  ) {
    const s = ctx.s;
    this.background = bg === 'cover' ? s.coverBg : bg === 'section' ? s.sectionBg : bg === 'content' ? s.contentBg : bg;
    this.dark = isDarkColor(bgColor(this.background));
    this.ink = this.dark ? (bg === 'cover' ? s.coverText : '#ffffff') : s.theme.colors.heading;
    this.sub = this.dark ? (bg === 'cover' ? s.coverSub : '#e5e7eb') : s.theme.colors.text;
  }

  get c() {
    return this.ctx.s.theme.colors;
  }

  /** Accent colour for text: accent1, or the subtitle colour when accent1 would blend into the background. */
  get accent(): string {
    const a = this.c.accent1;
    return Math.abs(luminance(a) - luminance(bgColor(this.background))) < 0.28 ? this.sub : a;
  }

  private px([x, y, w, h]: Box, square = false) {
    const { W, H } = this.ctx;
    const pw = Math.round(w * W);
    return { x: Math.round(x * W), y: Math.round(y * H), w: pw, h: square ? pw : Math.round(h * H) };
  }

  private textStyle(o: TextOpts): TextStyle {
    const s = this.ctx.s;
    const font = o.font === 'heading' ? s.theme.fonts.heading : o.font === 'mono' ? 'Courier New' : o.font === 'body' || !o.font ? s.theme.fonts.body : o.font;
    return {
      fontFamily: font,
      fontSize: Math.max(8, Math.round((o.size ?? 32) * this.ctx.k)),
      color: o.color ?? this.sub,
      bold: o.bold,
      italic: o.italic,
      align: o.align ?? 'left',
      verticalAlign: o.valign ?? 'top',
      lineHeight: o.lh ?? 1.3,
      letterSpacing: o.ls ?? 0,
    };
  }

  text(name: string, text: string, box: Box, o: TextOpts = {}): TextElement {
    const p = this.px(box);
    const content = o.upper ? text.toUpperCase() : text;
    const html = o.html ? content : para(content);
    const style = this.textStyle(o);
    // Bold display fonts run wider than the estimate's average glyph, so fit them to a narrower box.
    if (!o.noFit) style.fontSize = Math.max(8, fitFontSize(html, style.fontSize, p.w * (o.bold ? 0.85 : 0.95), p.h * 0.95, Math.max(1.15, style.lineHeight)));
    const el: TextElement = {
      id: uid(), type: 'text', name, ...p, rotation: o.rotation ?? 0, opacity: o.opacity ?? 1, html, style,
      ...(o.placeholder ? { placeholder: o.placeholder } : {}),
    };
    this.els.push(el);
    return el;
  }

  /** Heading in the style's display font. */
  title(text: string, box: Box, o: TextOpts = {}) {
    return this.text('Title', text, box, { font: 'heading', bold: true, color: this.ink, lh: 1.08, upper: this.ctx.s.upperTitles, ...o });
  }

  shape(kind: ShapeKind, box: Box, fill: string, o: ShapeOpts = {}): ShapeElement {
    const p = this.px(box, o.square);
    const el: ShapeElement = {
      id: uid(), type: 'shape', name: o.name ?? (o.text ? 'Button' : 'Decor shape'), shape: kind, ...p,
      rotation: o.rotation ?? 0, opacity: o.opacity ?? 1, fill,
      ...(o.fillOpacity != null && o.fillOpacity < 1 ? { fillOpacity: o.fillOpacity } : {}),
      stroke: o.stroke ?? 'transparent', strokeWidth: o.sw ? Math.max(1, Math.round(o.sw * this.ctx.k)) : 0,
    };
    if (o.text != null) {
      el.html = para(o.text);
      el.style = this.textStyle({ color: '#ffffff', align: 'center', valign: 'middle', bold: true, ...o.textOpts });
      el.style.fontSize = Math.max(8, fitFontSize(el.html, el.style.fontSize, el.w * 0.84, el.h * 0.84, el.style.lineHeight));
    }
    if (o.shadow) el.effects = { shadow: { x: 0, y: Math.round(10 * this.ctx.k), blur: Math.round(28 * this.ctx.k), color: 'rgba(15, 23, 42, 0.18)' } };
    this.els.push(el);
    return el;
  }

  /** A card: rounded rectangle in the style's card colour, with a soft shadow. */
  card(box: Box, fill = this.ctx.s.card, o: ShapeOpts = {}) {
    return this.shape('roundRect', box, fill, { shadow: true, name: 'Card', ...o });
  }

  /** A pill-shaped call-to-action button. */
  button(label: string, box: Box, fill = this.c.accent1, color = '#ffffff') {
    return this.shape('roundRect', box, fill, { text: label, textOpts: { color, size: 30 }, name: 'Button' });
  }

  /** An empty photo frame: drop a photo on it, or click an upload while it's selected. */
  frame(box: Box, shape: ShapeKind = 'rect', o: { square?: boolean; rotation?: number; name?: string } = {}): ImageElement {
    const el: ImageElement = { id: uid(), type: 'image', name: o.name ?? 'Photo frame', ...this.px(box, o.square), rotation: o.rotation ?? 0, opacity: 1, src: '', frame: { kind: 'shape', shape } };
    this.els.push(el);
    return el;
  }

  line(x: number, y: number, w: number, stroke: string, width = 3, o: { dash?: LineElement['dash']; endArrow?: boolean; rotation?: number } = {}): LineElement {
    const { W, H, k } = this.ctx;
    const el: LineElement = {
      id: uid(), type: 'line', name: o.endArrow ? 'Arrow' : 'Line', x: Math.round(x * W), y: Math.round(y * H) - 20, w: Math.round(w * W), h: 40,
      rotation: o.rotation ?? 0, opacity: 1, stroke, strokeWidth: Math.max(1, Math.round(width * k)), dash: o.dash ?? 'solid', ...(o.endArrow ? { endArrow: true } : {}),
    };
    this.els.push(el);
    return el;
  }

  /** Arrow between two points given in page fractions. */
  arrow(x1: number, y1: number, x2: number, y2: number, stroke: string, width = 4) {
    const { W, H, k } = this.ctx;
    const ax = x1 * W, ay = y1 * H, bx = x2 * W, by = y2 * H;
    const len = Math.hypot(bx - ax, by - ay);
    const angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    const el: LineElement = {
      id: uid(), type: 'line', name: 'Arrow', x: Math.round((ax + bx) / 2 - len / 2), y: Math.round((ay + by) / 2 - 20), w: Math.round(len), h: 40,
      rotation: Math.round(angle * 10) / 10, opacity: 1, stroke, strokeWidth: Math.max(1, Math.round(width * k)), dash: 'solid', endArrow: true,
    };
    this.els.push(el);
    return el;
  }

  /** A sticky note with handwriting-friendly text. */
  sticky(text: string, box: Box, color: string, rotation = 0) {
    return this.shape('rect', box, color, {
      rotation, shadow: true, name: 'Sticky note', square: true,
      text, textOpts: { color: '#1f2937', size: 34, bold: false, font: 'Patrick Hand' },
    });
  }

  table(box: Box, rows: string[][], o: { header?: boolean; banded?: boolean; size?: number; colWidths?: number[]; headerFill?: string } = {}): TableElement {
    const p = this.px(box);
    const cols = rows[0]?.length ?? 1;
    const el: TableElement = {
      id: uid(), type: 'table', name: 'Table', ...p, rotation: 0, opacity: 1,
      rows: rows.map((r) => r.map((t) => ({ html: `<p>${esc(t)}</p>` }))),
      colWidths: o.colWidths ?? Array.from({ length: cols }, () => 1 / cols),
      headerRow: o.header ?? true, banded: o.banded ?? true,
      borderColor: this.dark ? 'rgba(255,255,255,0.25)' : '#d1d5db',
      style: { ...this.textStyle({ size: o.size ?? 22, color: this.dark ? '#f8fafc' : '#1f2937' }), lineHeight: 1.2 },
      headerFill: o.headerFill ?? this.c.accent1, headerColor: '#ffffff',
      bandFill: this.dark ? 'rgba(255,255,255,0.06)' : '#f4f4f5', fill: this.dark ? 'rgba(255,255,255,0.03)' : '#ffffff',
    };
    this.els.push(el);
    return el;
  }

  chart(box: Box, chartType: ChartElement['chartType'], labels: string[], series: { name: string; values: number[] }[], title?: string): ChartElement {
    const c = this.c;
    const el: ChartElement = {
      id: uid(), type: 'chart', name: 'Chart', ...this.px(box), rotation: 0, opacity: 1, chartType, labels,
      series: series.map((x, i) => ({ ...x, color: [c.accent1, c.accent2, c.accent3, c.accent4][i % 4] })),
      ...(title ? { title } : {}), showLegend: series.length > 1 || chartType === 'pie' || chartType === 'doughnut',
      textColor: this.dark ? '#e5e7eb' : '#374151', fontFamily: this.ctx.s.theme.fonts.body,
    };
    this.els.push(el);
    return el;
  }

  build(): Slide {
    return {
      id: uid(),
      layoutId: 'layout-blank',
      background: this.background,
      elements: this.els,
      timeline: this.steps,
      notes: '',
      transition: { kind: 'none', durationMs: 0 },
      advance: this.afterMs ? { onClick: true, afterMs: this.afterMs } : { onClick: true },
    };
  }
}

// ------------------------------------------------------------------ Code highlighting
const KEYWORDS = new Set(
  'const let var function return if else for while import from export default class new async await try catch def print in of and or not True False None null undefined true false self lambda elif with as public private static void int string'.split(' '),
);

/** Syntax-coloured HTML for a few lines of code (JS/TS/Python-ish), one paragraph per line. */
export function highlightCode(code: string, dark: boolean): string {
  const col = dark
    ? { kw: '#c792ea', str: '#c3e88d', num: '#f78c6c', com: '#7f8ea3', fn: '#82aaff', txt: '#e5e7eb' }
    : { kw: '#7c3aed', str: '#15803d', num: '#c2410c', com: '#6b7280', fn: '#1d4ed8', txt: '#1f2937' };
  const span = (c: string, t: string) => `<span style="color:${c}">${esc(t)}</span>`;
  return code
    .split('\n')
    .map((line) => {
      let out = '';
      const re = /(#.*$|\/\/.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)|(\s+)|(.)/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line))) {
        if (m[1]) out += span(col.com, m[1]);
        else if (m[2]) out += span(col.str, m[2]);
        else if (m[3]) out += span(col.num, m[3]);
        else if (m[4]) out += KEYWORDS.has(m[4]) ? span(col.kw, m[4]) : span(col.fn, m[4]);
        else if (m[5]) out += KEYWORDS.has(m[5]) ? span(col.kw, m[5]) : span(col.txt, m[5]);
        else if (m[6]) out += m[6].replace(/ /g, '&nbsp;');
        else out += span(col.txt, m[7]);
      }
      return `<p>${out || '&nbsp;'}</p>`;
    })
    .join('');
}
