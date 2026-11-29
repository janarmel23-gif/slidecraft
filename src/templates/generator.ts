import { createPresentation, uid } from '../model/factories';
import type {
  AnimationStep,
  Background,
  LineElement,
  Presentation,
  ShapeElement,
  ShapeKind,
  Size,
  Slide,
  SlideElement,
  TextElement,
  TextStyle,
} from '../model/types';
import { getEffect } from '../animation/effects';
import { getTransition } from '../animation/transitions';
import { getBlueprint, type Blueprint, type SlideSpec } from './blueprints';
import { decorate, getStyle, type DesignStyle } from './styles';
import { getLevel, type Level, type LevelId } from './levels';

export interface GenerateOptions {
  blueprintId: string;
  styleId: string;
  topic?: string;
  /** Total slides including cover and closing (3–20). Defaults to the blueprint's own length. */
  slideCount?: number;
  size?: Size;
  /** Add entrance animations and transitions in the style's signature motion. */
  animate?: boolean;
  /** School level: bigger text and fewer quiz choices for younger classes. */
  level?: LevelId;
  /** Use these slides instead of the blueprint's (e.g. content written by AI). */
  specs?: SlideSpec[];
  /** Speaker notes, one per slide (same order as the slides). */
  notes?: string[];
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Pick slides for the requested count: always keep cover and closing, fill with extras. */
export function pickSlides(bp: Blueprint, count?: number): SlideSpec[] {
  if (!count) return bp.slides;
  const n = Math.max(3, Math.min(20, Math.round(count)));
  const cover = bp.slides[0];
  const closing = bp.slides[bp.slides.length - 1];
  const middle = bp.slides.slice(1, -1);
  const extras = bp.extras?.length ? bp.extras : middle;
  const body: SlideSpec[] = middle.slice(0, n - 2);
  for (let i = 0; body.length < n - 2; i++) body.push(extras[i % extras.length]);
  return [cover, ...body, closing];
}

function bgColor(bg: Background): string {
  switch (bg.kind) {
    case 'solid':
      return bg.color;
    case 'gradient':
      return bg.stops[Math.floor(bg.stops.length / 2)]?.color ?? '#ffffff';
    case 'pattern':
      return bg.bg;
    default:
      return '#ffffff';
  }
}
function isDark(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const v = parseInt(m[1], 16);
  const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.55;
}

/**
 * Shrink a font size until the text is estimated to fit its box (word-wrap estimate using
 * average glyph widths). Only ever shrinks; short text keeps its designed size.
 */
export function fitFontSize(html: string, size: number, boxW: number, boxH: number, lineHeight: number): number {
  const paragraphs = html
    .split(/<\/p>|<br\s*\/?>|<\/li>/i)
    .map((p) => p.replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/gi, 'x').trim())
    .filter((p, _i, all) => p || all.length === 1);
  const listIndent = /<li/i.test(html) ? 1.2 : 0;
  let fs = size;
  for (let i = 0; i < 24; i++) {
    let lines = 0;
    for (const p of paragraphs) {
      const upper = /[A-Z]/.test(p) && p === p.toUpperCase();
      // Average advance width of bold display fonts (Montserrat/Poppins are wide).
      const charW = fs * (upper ? 0.78 : 0.6);
      const perLine = Math.max(1, Math.floor((boxW - listIndent * fs) / charW));
      let cur = 0;
      let n = 1;
      for (const w of p.split(/\s+/)) {
        const len = w.length + (cur ? 1 : 0);
        if (cur > 0 && cur + len > perLine) {
          n++;
          cur = w.length;
        } else cur += len;
        while (cur > perLine) {
          n++;
          cur -= perLine;
        }
      }
      lines += n;
    }
    if (lines * fs * lineHeight <= boxH * 0.98) break;
    fs *= 0.93;
  }
  return Math.round(fs);
}

/** Builds elements in fractions of the slide so every size works. */
class SlideBuilder {
  els: SlideElement[] = [];
  /** Interactive steps (quiz reveals, vocab flips) that every teaching slide gets. */
  steps: AnimationStep[] = [];

  anim(el: SlideElement, effectId: string, trigger: AnimationStep['trigger'], delayMs = 0) {
    const def = getEffect(effectId);
    if (!def) return;
    this.steps.push({
      id: uid(),
      elementId: el.id,
      type: def.type,
      effect: def.id,
      trigger,
      delayMs,
      durationMs: def.durationMs,
      ...(def.defaultDirection ? { direction: def.defaultDirection } : {}),
    });
  }
  constructor(
    private W: number,
    private H: number,
    private k: number,
    private s: DesignStyle,
    private topic: string,
    private level?: Level,
  ) {}

  fill(text: string): string {
    const t = text.replaceAll('{topic}', this.topic).replaceAll('{level}', this.level?.grades ?? 'Your class');
    return escapeHtml(t);
  }
  title(text: string): string {
    const t = this.fill(text);
    return this.s.upperTitles ? t.toUpperCase() : t;
  }

  text(
    name: string,
    html: string,
    [x, y, w, h]: number[],
    style: Partial<TextStyle> & { opacity?: number; placeholder?: TextElement['placeholder'] } = {},
  ): TextElement {
    const { opacity, placeholder, ...st } = style;
    const el: TextElement = {
      id: uid(),
      type: 'text',
      name,
      x: Math.round(x * this.W),
      y: Math.round(y * this.H),
      w: Math.round(w * this.W),
      h: Math.round(h * this.H),
      rotation: 0,
      opacity: opacity ?? 1,
      ...(placeholder ? { placeholder } : {}),
      html,
      style: {
        fontFamily: this.s.theme.fonts.body,
        color: this.s.theme.colors.text,
        align: 'left',
        verticalAlign: 'top',
        lineHeight: 1.3,
        letterSpacing: 0,
        ...st,
        fontSize: Math.max(10, Math.round((st.fontSize ?? 36) * this.k * (this.level?.textScale ?? 1))),
      },
    };
    el.style.fontSize = Math.max(10, fitFontSize(html, el.style.fontSize, el.w, el.h, el.style.lineHeight));
    this.els.push(el);
    return el;
  }

  shape(
    kind: ShapeKind,
    name: string,
    [x, y, w, h]: number[],
    fill: string,
    extra: Partial<Pick<ShapeElement, 'stroke' | 'strokeWidth' | 'opacity' | 'html'>> & { textStyle?: Partial<TextStyle>; square?: boolean } = {},
  ): ShapeElement {
    const pw = Math.round(w * this.W);
    const ph = extra.square ? pw : Math.round(h * this.H);
    const el: ShapeElement = {
      id: uid(),
      type: 'shape',
      name,
      shape: kind,
      x: Math.round(x * this.W),
      y: Math.round(y * this.H),
      w: pw,
      h: ph,
      rotation: 0,
      opacity: extra.opacity ?? 1,
      fill,
      stroke: extra.stroke ?? 'transparent',
      strokeWidth: extra.strokeWidth ?? 0,
      ...(extra.html != null
        ? {
            html: extra.html,
            style: {
              fontFamily: this.s.theme.fonts.body,
              color: '#ffffff',
              align: 'center',
              verticalAlign: 'middle',
              lineHeight: 1.3,
              letterSpacing: 0,
              ...extra.textStyle,
              fontSize: Math.max(10, Math.round((extra.textStyle?.fontSize ?? 32) * this.k * (this.level?.textScale ?? 1))),
            },
          }
        : {}),
    };
    if (el.html && el.style) {
      // Shape text sits inside 8% padding on every side.
      el.style.fontSize = Math.max(10, fitFontSize(el.html, el.style.fontSize, el.w * 0.84, el.h - el.w * 0.16, el.style.lineHeight));
    }
    // Cards and badges get a soft, layered drop shadow so they read as real paper/objects.
    const isCard = kind === 'roundRect' && pw > this.W * 0.08 && ph > this.H * 0.08 && fill !== 'transparent';
    if (isCard || (kind === 'ellipse' && name.startsWith('Number'))) {
      el.effects = { shadow: { x: 0, y: Math.round(12 * this.k), blur: Math.round(30 * this.k), color: 'rgba(15, 23, 42, 0.18)' } };
    }
    this.els.push(el);
    return el;
  }

  line([x, y, w]: number[], stroke: string, strokeWidth: number): LineElement {
    const el: LineElement = {
      id: uid(),
      type: 'line',
      name: 'Line',
      x: Math.round(x * this.W),
      y: Math.round(y * this.H) - 20,
      w: Math.round(w * this.W),
      h: 40,
      rotation: 0,
      opacity: 1,
      stroke,
      strokeWidth: Math.max(1, Math.round(strokeWidth * this.k)),
      dash: 'solid',
    };
    this.els.push(el);
    return el;
  }
}

function buildSlide(spec: SlideSpec, deck: Presentation, s: DesignStyle, topic: string, level?: Level): Slide {
  const { w: W, h: H } = deck.size;
  const k = Math.min(W / 1920, H / 1080);
  const b = new SlideBuilder(W, H, k, s, topic, level);
  const c = s.theme.colors;
  const heading = s.theme.fonts.heading;

  const isCover = spec.kind === 'cover' || spec.kind === 'closing';
  const background = isCover ? s.coverBg : spec.kind === 'section' ? s.sectionBg : s.contentBg;
  const dark = isDark(bgColor(background));
  const decor = decorate(isCover || spec.kind === 'section' ? s.coverDecor : s.contentDecor, s, W, H, dark);

  const leftDecor = s.contentDecor.includes('sidebar') || s.contentDecor.includes('margin');
  const L = leftDecor && !isCover ? 0.1 : 0.07;
  const CW = 1 - L - 0.07;
  const headColor = dark ? '#ffffff' : c.heading;
  const textColor = dark ? '#e5e7eb' : c.text;
  const contentTitle = (title: string) => {
    b.text('Title', b.title(title), [L, 0.07, CW, 0.13], { fontFamily: heading, fontSize: 60, bold: true, color: headColor, verticalAlign: 'middle', placeholder: 'title' });
    b.shape('rect', 'Title accent', [L, 0.205, 0.05, 0.008], c.accent1);
  };
  const ul = (items: string[]) => `<ul>${items.map((i) => `<li><p>${b.fill(i)}</p></li>`).join('')}</ul>`;

  switch (spec.kind) {
    case 'cover': {
      const center = s.coverAlign === 'center';
      const x = center ? 0.1 : 0.08;
      const w = center ? 0.8 : 0.6;
      const align = center ? 'center' : 'left';
      const title = b.title(spec.title);
      if (spec.kicker) b.text('Kicker', b.fill(spec.kicker), [x, 0.22, w, 0.06], { fontSize: 26, bold: true, letterSpacing: 6, color: s.coverSub, align });
      b.text('Title', title, [x, 0.29, w, 0.3], { fontFamily: heading, fontSize: title.length > 26 ? 84 : 108, bold: true, lineHeight: 1.05, color: s.coverText, align, verticalAlign: 'middle', placeholder: 'title' });
      b.text('Subtitle', b.fill(spec.subtitle), [x, 0.62, w, 0.09], { fontSize: 38, color: s.coverSub, align, placeholder: 'subtitle' });
      if (spec.footer) b.text('Footer', b.fill(spec.footer), [x, 0.82, w, 0.06], { fontSize: 24, color: s.coverSub, align, opacity: 0.85 });
      break;
    }
    case 'closing': {
      b.text('Title', b.title(spec.title), [0.1, 0.34, 0.8, 0.2], { fontFamily: heading, fontSize: 112, bold: true, color: s.coverText, align: 'center', verticalAlign: 'middle', placeholder: 'title' });
      b.text('Subtitle', b.fill(spec.subtitle), [0.12, 0.57, 0.76, 0.12], { fontSize: 38, color: s.coverSub, align: 'center' });
      break;
    }
    case 'section': {
      b.text('Section number', b.fill(spec.number), [L, 0.18, 0.5, 0.28], { fontFamily: heading, fontSize: 220, bold: true, color: dark ? '#ffffff' : c.accent1, opacity: 0.35, verticalAlign: 'bottom' });
      b.text('Title', b.title(spec.title), [L, 0.48, 0.8, 0.16], { fontFamily: heading, fontSize: 92, bold: true, color: headColor, placeholder: 'title' });
      if (spec.subtitle) b.text('Subtitle', b.fill(spec.subtitle), [L, 0.66, 0.7, 0.08], { fontSize: 36, color: dark ? '#e0e7ff' : s.muted });
      break;
    }
    case 'agenda': {
      contentTitle(spec.title);
      const items = spec.items.slice(0, 8);
      const cols = items.length > 4 ? 2 : 1;
      const perCol = Math.ceil(items.length / cols);
      const colW = CW / cols;
      const rowH = Math.min(0.14, 0.62 / perCol);
      items.forEach((item, i) => {
        const col = Math.floor(i / perCol);
        const row = i % perCol;
        const x = L + col * colW;
        const y = 0.29 + row * rowH;
        const d = rowH * 0.62;
        b.shape('ellipse', `Number ${i + 1}`, [x, y, (d * H) / W, d], i % 2 ? c.accent2 : c.accent1, { html: `<p><strong>${i + 1}</strong></p>`, textStyle: { fontSize: 30, bold: true } });
        b.text(`Item ${i + 1}`, b.fill(item), [x + (d * H) / W + 0.02, y, colW - 0.1, d], { fontSize: 38, color: textColor, verticalAlign: 'middle' });
      });
      break;
    }
    case 'bullets': {
      contentTitle(spec.title);
      if (spec.highlight) {
        b.text('Body', ul(spec.items), [L, 0.28, CW * 0.56, 0.6], { fontSize: 38, lineHeight: 1.6, color: textColor, placeholder: 'body' });
        const cx = L + CW * 0.62;
        const cw = CW * 0.38;
        b.shape('roundRect', 'Card', [cx, 0.28, cw, 0.56], s.card, {
          html: `<p><strong>KEY POINT</strong></p><p>${b.fill(spec.highlight)}</p>`,
          textStyle: { fontSize: 36, color: s.cardText, align: 'left', lineHeight: 1.4, fontFamily: heading },
        });
        b.shape('rect', 'Card accent', [cx, 0.28, cw, 0.012], c.accent1);
      } else {
        b.text('Body', ul(spec.items), [L, 0.28, CW, 0.6], { fontSize: 40, lineHeight: 1.6, color: textColor, placeholder: 'body' });
      }
      break;
    }
    case 'twoColumn': {
      contentTitle(spec.title);
      const gap = 0.03;
      const cw = (CW - gap) / 2;
      [spec.left, spec.right].forEach((col, i) => {
        const x = L + i * (cw + gap);
        b.shape('roundRect', 'Card', [x, 0.27, cw, 0.62], s.card);
        b.shape('rect', 'Card accent', [x, 0.27, cw, 0.012], i ? c.accent2 : c.accent1);
        b.text('Heading', b.fill(col.heading), [x + 0.025, 0.31, cw - 0.05, 0.08], { fontFamily: heading, fontSize: 42, bold: true, color: i ? c.accent2 : c.accent1 });
        b.text('Body', ul(col.items), [x + 0.025, 0.41, cw - 0.05, 0.44], { fontSize: 34, lineHeight: 1.55, color: s.cardText });
      });
      break;
    }
    case 'stats': {
      contentTitle(spec.title);
      const n = spec.stats.length;
      const gap = 0.025;
      const cw = (CW - gap * (n - 1)) / n;
      spec.stats.forEach((st, i) => {
        const x = L + i * (cw + gap);
        b.shape('roundRect', 'Card', [x, 0.3, cw, 0.5], s.card);
        b.text('Value', b.fill(st.value), [x, 0.36, cw, 0.2], { fontFamily: heading, fontSize: 116, bold: true, color: i % 2 ? c.accent2 : c.accent1, align: 'center', verticalAlign: 'middle' });
        b.text('Label', b.fill(st.label), [x + 0.02, 0.6, cw - 0.04, 0.12], { fontSize: 34, color: s.muted, align: 'center' });
      });
      break;
    }
    case 'quote': {
      b.text('Quote mark', '<p>“</p>', [0.08, 0.03, 0.2, 0.4], { fontFamily: heading, fontSize: 280, bold: true, color: c.accent1, lineHeight: 1 });
      b.text('Quote', b.fill(spec.quote), [0.14, 0.3, 0.72, 0.36], { fontFamily: heading, fontSize: 56, italic: true, color: headColor, align: 'center', verticalAlign: 'middle', lineHeight: 1.35 });
      b.text('Author', `— ${b.fill(spec.author)}`, [0.14, 0.7, 0.72, 0.08], { fontSize: 32, color: s.muted, align: 'center' });
      break;
    }
    case 'team': {
      contentTitle(spec.title);
      const people = spec.people.slice(0, 5);
      const colW = CW / people.length;
      people.forEach((p, i) => {
        const x = L + i * colW;
        const d = Math.min(0.26 * H, colW * W * 0.7);
        const initials = p.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
        b.shape('ellipse', `Photo ${i + 1}`, [x + (colW - d / W) / 2, 0.29, d / W, d / H], i % 2 ? c.accent2 : c.accent1, { html: `<p><strong>${escapeHtml(initials)}</strong></p>`, textStyle: { fontSize: 64, bold: true, fontFamily: heading } });
        b.text('Name', b.fill(p.name), [x, 0.29 + d / H + 0.03, colW, 0.07], { fontSize: 36, bold: true, color: headColor, align: 'center' });
        b.text('Role', b.fill(p.role), [x, 0.29 + d / H + 0.1, colW, 0.06], { fontSize: 28, color: s.muted, align: 'center' });
      });
      break;
    }
    case 'timeline': {
      contentTitle(spec.title);
      const steps = spec.steps.slice(0, 6);
      b.line([L + 0.02, 0.56, CW - 0.04], c.accent2, 8);
      const slot = CW / steps.length;
      steps.forEach((st, i) => {
        const cx = L + slot * (i + 0.5);
        const d = 0.055;
        b.shape('ellipse', `Marker ${i + 1}`, [cx - (d * H) / W / 2, 0.56 - d / 2, (d * H) / W, d], c.accent1, { stroke: '#ffffff', strokeWidth: 4 });
        b.text('Label', b.fill(st.label), [cx - slot / 2, 0.39, slot, 0.09], { fontFamily: heading, fontSize: 40, bold: true, color: c.accent1, align: 'center', verticalAlign: 'bottom' });
        b.text('Detail', b.fill(st.text), [cx - slot / 2 + 0.01, 0.62, slot - 0.02, 0.14], { fontSize: 32, color: textColor, align: 'center' });
      });
      break;
    }
    case 'bars': {
      contentTitle(spec.title);
      const bars = spec.bars.slice(0, 8);
      const max = Math.max(1, ...bars.map((x) => x.value));
      const base = 0.8;
      const slot = (CW - 0.04) / bars.length;
      const bw = Math.min(0.09, slot * 0.55);
      b.line([L, base, CW], s.muted, 3);
      bars.forEach((bar, i) => {
        const hFrac = (bar.value / max) * 0.4;
        const x = L + 0.02 + slot * i + (slot - bw) / 2;
        b.shape('rect', `Bar ${bar.label}`, [x, base - hFrac, bw, hFrac], bar.value === max ? c.accent2 : c.accent1);
        b.text('Value', String(bar.value), [x - 0.02, base - hFrac - 0.07, bw + 0.04, 0.06], { fontSize: 30, bold: true, color: headColor, align: 'center', verticalAlign: 'bottom' });
        b.text('Category', b.fill(bar.label), [x - 0.03, base + 0.015, bw + 0.06, 0.06], { fontSize: 28, color: s.muted, align: 'center' });
      });
      if (spec.caption) b.text('Caption', b.fill(spec.caption), [L, 0.89, CW, 0.05], { fontSize: 24, color: s.muted, align: 'center', italic: true });
      break;
    }
    // ------------------------------------------------ Teaching slides
    case 'quiz': {
      const q = b.title(spec.title);
      b.text('Title', q, [L, 0.05, CW, 0.1], { fontFamily: heading, fontSize: 48, bold: true, color: c.accent1, verticalAlign: 'middle', placeholder: 'title' });
      b.text('Question', b.fill(spec.question), [L, 0.15, CW, 0.13], { fontFamily: heading, fontSize: 52, bold: true, color: headColor, verticalAlign: 'middle' });
      // Younger classes get fewer choices; the correct one is always kept.
      const max = Math.min(4, level?.maxOptions ?? 4);
      const indexed = spec.options.map((o, i) => ({ o, i }));
      const others = indexed.filter((x) => x.i !== spec.answer).slice(0, max - 1);
      const keep = [...others, ...indexed.filter((x) => x.i === spec.answer)].sort((p, q) => p.i - q.i);
      const opts = keep.map((k2) => k2.o);
      const answer = keep.findIndex((k2) => k2.i === spec.answer);
      const two = opts.length <= 2;
      const gap = 0.025;
      const cols = opts.length === 3 ? 3 : 2;
      const rows = Math.ceil(opts.length / cols);
      const cw = (CW - gap) / cols;
      const top = 0.33;
      const areaH = rows === 1 ? 0.42 : 0.5;
      const ch = (areaH - gap * (rows - 1)) / rows;
      const letters = two ? ['', ''] : ['A', 'B', 'C', 'D'];
      const colors = [c.accent1, c.accent2, c.accent3, c.accent4];
      let correct: ShapeElement | null = null;
      opts.forEach((opt, i) => {
        const x = L + (i % cols) * (cw + gap);
        const y = top + Math.floor(i / cols) * (ch + gap);
        const label = letters[i] ? `<strong>${letters[i]}.</strong> ` : '';
        const card = b.shape('roundRect', i === answer ? `Answer ${letters[i] || opt} (correct)` : `Answer ${letters[i] || opt}`, [x, y, cw, ch], s.card, {
          stroke: colors[i % 4],
          strokeWidth: 4,
          html: `<p>${label}${b.fill(opt)}</p>`,
          textStyle: { fontSize: two ? 64 : cols === 3 ? 44 : 40, color: s.cardText, align: two ? 'center' : 'left', fontFamily: two ? heading : s.theme.fonts.body, bold: two },
        });
        if (i === answer) correct = card;
      });
      if (correct) {
        const cc = correct as ShapeElement;
        const bw = 0.17;
        const badge = b.shape('roundRect', 'Correct badge', [(cc.x + cc.w) / W - bw - 0.01, cc.y / H - 0.045, bw, 0.075], '#16a34a', {
          html: '<p><strong>✓ Correct!</strong></p>',
          textStyle: { fontSize: 32, color: '#ffffff', bold: true },
        });
        // Click 1: the right answer celebrates (with confetti) and the badge pops in.
        b.anim(cc, 'tada', 'onClick');
        b.anim(badge, 'pop', 'withPrev');
        b.anim(badge, 'confetti', 'withPrev', 150);
        if (spec.explanation) {
          const ex = b.text('Explanation', `💡 ${b.fill(spec.explanation)}`, [L, top + areaH + 0.03, CW, 0.07], { fontSize: 30, italic: true, color: s.muted, align: 'center' });
          b.anim(ex, 'fade', 'afterPrev');
        }
      }
      break;
    }
    case 'vocab': {
      contentTitle(spec.title);
      const words = spec.words.slice(0, 6);
      const cols = words.length > 4 ? 3 : 2;
      const rows = Math.ceil(words.length / cols);
      const gap = 0.025;
      const cw = (CW - gap * (cols - 1)) / cols;
      const ch = (0.6 - gap * (rows - 1)) / rows;
      words.forEach((wd, i) => {
        const x = L + (i % cols) * (cw + gap);
        const y = 0.27 + Math.floor(i / cols) * (ch + gap);
        b.shape('roundRect', `Word card ${i + 1}`, [x, y, cw, ch], s.card);
        b.shape('rect', 'Card accent', [x, y, 0.008, ch], [c.accent1, c.accent2, c.accent3, c.accent4][i % 4]);
        b.text(`Term ${i + 1}`, b.fill(wd.term), [x + 0.025, y + ch * 0.1, cw - 0.04, ch * 0.36], { fontFamily: heading, fontSize: 48, bold: true, color: [c.accent1, c.accent2, c.accent3, c.accent4][i % 4], verticalAlign: 'middle' });
        const meaning = b.text(`Meaning ${i + 1}`, b.fill(wd.meaning), [x + 0.025, y + ch * 0.5, cw - 0.04, ch * 0.42], { fontSize: 30, color: s.cardText });
        // Each meaning flips in on its own click, so students can guess first.
        b.anim(meaning, 'flip', 'onClick');
      });
      b.text('Hint', 'Click to reveal each meaning', [L, 0.9, CW, 0.05], { fontSize: 22, italic: true, color: s.muted, align: 'right' });
      break;
    }
    case 'steps': {
      contentTitle(spec.title);
      const steps = spec.steps.slice(0, 5);
      const slot = CW / steps.length;
      steps.forEach((st, i) => {
        const x = L + slot * i;
        b.shape(i === 0 ? 'pentagon' : 'chevron', `Step ${i + 1}`, [x, 0.34, slot * 0.98, 0.2], [c.accent1, c.accent2, c.accent3, c.accent4][i % 4], {
          html: `<p><strong>${b.fill(st.label)}</strong></p>`,
          textStyle: { fontSize: 40, bold: true, fontFamily: heading, color: '#ffffff' },
        });
        b.text(`Step text ${i + 1}`, b.fill(st.text), [x + 0.01, 0.6, slot - 0.02, 0.22], { fontSize: 32, color: textColor, align: 'center' });
      });
      break;
    }
    case 'kwl': {
      contentTitle(spec.title);
      const cols = [
        { h: 'K', t: 'What I Know' },
        { h: 'W', t: 'What I Want to know' },
        { h: 'L', t: 'What I Learned' },
      ];
      const gap = 0.02;
      const cw = (CW - gap * 2) / 3;
      cols.forEach((col, i) => {
        const x = L + i * (cw + gap);
        const color = [c.accent1, c.accent2, c.accent4][i];
        b.shape('roundRect', `${col.h} column`, [x, 0.27, cw, 0.64], s.card, { stroke: color, strokeWidth: 3 });
        b.shape('roundRect', `${col.h} header`, [x, 0.27, cw, 0.11], color, {
          html: `<p><strong>${col.h}</strong> · ${col.t}</p>`,
          textStyle: { fontSize: 32, color: '#ffffff', fontFamily: heading },
        });
        b.text(`${col.h} notes`, '<ul><li><p>…</p></li><li><p>…</p></li><li><p>…</p></li></ul>', [x + 0.02, 0.41, cw - 0.04, 0.46], { fontSize: 32, lineHeight: 1.8, color: s.muted });
      });
      break;
    }
    case 'discussion': {
      b.text('Title', b.title(spec.title), [0.1, 0.08, 0.8, 0.1], { fontFamily: heading, fontSize: 48, bold: true, color: c.accent1, align: 'center', placeholder: 'title' });
      b.text('Question', b.fill(spec.question), [0.1, 0.2, 0.8, 0.3], { fontFamily: heading, fontSize: 68, bold: true, color: headColor, align: 'center', verticalAlign: 'middle', lineHeight: 1.2 });
      const chips = [
        { t: 'Think', d: 'on your own' },
        { t: 'Pair', d: 'with a partner' },
        { t: 'Share', d: 'with the class' },
      ];
      const cw = 0.2;
      const startX = 0.5 - (cw * 3 + 0.04) / 2;
      chips.forEach((ch, i) => {
        const chip = b.shape('roundRect', `${ch.t} chip`, [startX + i * (cw + 0.02), 0.58, cw, 0.14], [c.accent1, c.accent2, c.accent4][i], {
          html: `<p><strong>${i + 1}. ${ch.t}</strong></p><p>${ch.d}</p>`,
          textStyle: { fontSize: 30, color: '#ffffff', lineHeight: 1.2 },
        });
        b.anim(chip, 'pop', i === 0 ? 'onClick' : 'afterPrev');
      });
      b.shape('ellipse', 'Timer', [0.5 - (0.13 * H) / W / 2, 0.76, (0.13 * H) / W, 0.13], s.card, {
        stroke: c.accent3,
        strokeWidth: 4,
        html: `<p><strong>⏱ ${spec.minutes} min</strong></p>`,
        textStyle: { fontSize: 26, color: s.cardText },
      });
      break;
    }
    case 'cards': {
      // Big picture cards for young learners: emoji on top, word below, popping in per click.
      contentTitle(spec.title);
      const items = spec.cards.slice(0, 6);
      const cols = items.length <= 4 ? items.length : 3;
      const rows = Math.ceil(items.length / cols);
      const gap = 0.025;
      const cw = (CW - gap * (cols - 1)) / cols;
      const top = 0.26;
      const ch = (0.66 - gap * (rows - 1)) / rows;
      const colors = [c.accent1, c.accent2, c.accent3, c.accent4];
      items.forEach((it, i) => {
        const x = L + (i % cols) * (cw + gap);
        const y = top + Math.floor(i / cols) * (ch + gap);
        const color = colors[i % 4];
        const card = b.shape('roundRect', `Card ${it.label}`, [x, y, cw, ch], s.card, { stroke: color, strokeWidth: 5 });
        const emoji = b.text(`Picture ${i + 1}`, b.fill(it.emoji), [x, y + ch * 0.06, cw, ch * 0.6], { fontSize: rows === 1 ? 170 : 120, align: 'center', verticalAlign: 'middle', lineHeight: 1.1 });
        const label = b.text(`Word ${i + 1}`, b.fill(it.label), [x + 0.01, y + ch * 0.66, cw - 0.02, ch * 0.3], { fontFamily: heading, fontSize: rows === 1 ? 56 : 44, bold: true, color, align: 'center', verticalAlign: 'middle' });
        if (spec.reveal !== false) {
          b.anim(card, 'pop', 'onClick');
          b.anim(emoji, 'jackInBox', 'withPrev');
          b.anim(label, 'pop', 'withPrev', 150);
        }
      });
      break;
    }
    case 'countIt': {
      // Objects appear one by one (counting along), then the number pops up with gold stars.
      contentTitle(spec.title);
      const n = Math.max(1, Math.min(10, spec.count));
      const perRow = n <= 5 ? n : Math.ceil(n / 2);
      const rows = Math.ceil(n / perRow);
      const areaW = CW * 0.68;
      const cell = Math.min(areaW / perRow, (0.6 * H) / rows / W);
      for (let i = 0; i < n; i++) {
        const r = Math.floor(i / perRow);
        const col = i % perRow;
        const inRow = Math.min(perRow, n - r * perRow);
        const x = L + (areaW - inRow * cell) / 2 + col * cell;
        const y = 0.27 + r * ((cell * W) / H);
        const item = b.text(`Item ${i + 1}`, b.fill(spec.emoji), [x, y, cell, (cell * W) / H], { fontSize: Math.round(Math.min(170, cell * 1920 * 0.62)), align: 'center', verticalAlign: 'middle', lineHeight: 1 });
        b.anim(item, 'pop', 'afterPrev', i === 0 ? 300 : 120);
      }
      const d = 0.3;
      const num = b.shape('ellipse', 'Answer number', [L + CW * 0.75, 0.36, (d * H) / W, d], c.accent1, {
        html: `<p><strong>${n}</strong></p>`,
        textStyle: { fontSize: 150, bold: true, fontFamily: heading, color: '#ffffff', lineHeight: 1 },
      });
      b.text('Prompt', 'Count with me!', [L + CW * 0.7, 0.7, CW * 0.3, 0.08], { fontSize: 34, color: s.muted, align: 'center', italic: true });
      b.anim(num, 'pop', 'onClick');
      b.anim(num, 'starBurst', 'withPrev', 200);
      break;
    }
    case 'imageText': {
      b.shape('roundRect', 'Image placeholder', [L, 0.12, 0.4, 0.76], s.card, {
        html: '<p>Drop your image here</p>',
        textStyle: { fontSize: 30, color: s.muted },
      });
      b.text('Title', b.title(spec.title), [L + 0.46, 0.28, 0.42, 0.14], { fontFamily: heading, fontSize: 64, bold: true, color: headColor, placeholder: 'title' });
      b.shape('rect', 'Title accent', [L + 0.46, 0.43, 0.05, 0.008], c.accent1);
      b.text('Body', b.fill(spec.text), [L + 0.46, 0.47, 0.4, 0.34], { fontSize: 36, lineHeight: 1.5, color: textColor });
      break;
    }
  }

  return {
    id: uid(),
    layoutId: 'layout-blank',
    background,
    elements: [...decor, ...b.els],
    timeline: b.steps,
    notes: '',
    transition: { kind: 'none', durationMs: 500 },
    advance: { onClick: true },
  };
}

/** Entrance for every non-decor element in reading order, plus the style's transition. */
export function addMotion(slide: Slide, s: DesignStyle, first: boolean) {
  const def = getEffect(s.entrance);
  if (def) {
    // Elements that already have an interactive reveal keep it; everything else enters
    // automatically before the first click.
    const interactive = new Set(slide.timeline.map((st) => st.elementId));
    const content = slide.elements
      .filter((e) => !e.name.startsWith('Decor') && !interactive.has(e.id))
      .slice()
      .sort((a, b) => (Math.abs(a.y - b.y) > 40 ? a.y - b.y : a.x - b.x));
    const textOf = (el: SlideElement) => ('html' in el && el.html ? el.html.replace(/<[^>]+>/g, '').trim() : '');
    const writing = def.group === 'writing';
    const auto = content.map((el, i): AnimationStep => {
      const text = textOf(el);
      if (writing) {
        // Writing styles: text boxes write one after another (timed to their length) while
        // shapes and other pieces simply fade in alongside.
        const writes = text.length > 0;
        return {
          id: uid(),
          elementId: el.id,
          type: 'entrance',
          effect: writes ? def.id : 'fade',
          trigger: i === 0 || writes ? 'afterPrev' : 'withPrev',
          delayMs: 0,
          durationMs: writes ? Math.round(Math.min(2400, Math.max(500, text.length * 45))) : 500,
        };
      }
      return {
        id: uid(),
        elementId: el.id,
        type: 'entrance',
        effect: def.id,
        trigger: i === 0 ? 'afterPrev' : 'withPrev',
        delayMs: i === 0 ? 0 : 120,
        durationMs: def.durationMs,
        ...(def.defaultDirection ? { direction: def.defaultDirection } : {}),
      };
    });
    slide.timeline = [...auto, ...slide.timeline];
  }
  if (!first) {
    const t = getTransition(s.transition);
    slide.transition = { kind: t.kind, durationMs: t.durationMs || 600, direction: t.directions?.[0] };
  }
}

/** Build a complete, editable deck from a blueprint + style. Pure: no storage side effects. */
export function generateDeck(o: GenerateOptions): Presentation {
  const bp = getBlueprint(o.blueprintId);
  const style = getStyle(o.styleId);
  const topic = (o.topic ?? '').trim() || bp.defaultTopic;
  const deck = createPresentation({ title: topic, size: o.size, theme: style.theme });
  deck.masters[0].background = style.contentBg;
  const specs = o.specs?.length ? o.specs : pickSlides(bp, o.slideCount);
  deck.slides = specs.map((spec) => buildSlide(spec, deck, style, topic, getLevel(o.level)));
  o.notes?.forEach((n, i) => deck.slides[i] && n && (deck.slides[i].notes = n));
  if (o.animate) deck.slides.forEach((sl, i) => addMotion(sl, style, i === 0));
  return deck;
}
