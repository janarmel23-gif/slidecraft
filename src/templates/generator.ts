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

export interface GenerateOptions {
  blueprintId: string;
  styleId: string;
  topic?: string;
  /** Total slides including cover and closing (3–20). Defaults to the blueprint's own length. */
  slideCount?: number;
  size?: Size;
  /** Add entrance animations and transitions in the style's signature motion. */
  animate?: boolean;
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

/** Builds elements in fractions of the slide so every size works. */
class SlideBuilder {
  els: SlideElement[] = [];
  constructor(
    private W: number,
    private H: number,
    private k: number,
    private s: DesignStyle,
    private topic: string,
  ) {}

  fill(text: string): string {
    const t = text.replaceAll('{topic}', this.topic);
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
        fontSize: Math.max(10, Math.round((st.fontSize ?? 36) * this.k)),
      },
    };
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
              fontSize: Math.max(10, Math.round((extra.textStyle?.fontSize ?? 32) * this.k)),
            },
          }
        : {}),
    };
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

function buildSlide(spec: SlideSpec, deck: Presentation, s: DesignStyle, topic: string): Slide {
  const { w: W, h: H } = deck.size;
  const k = Math.min(W / 1920, H / 1080);
  const b = new SlideBuilder(W, H, k, s, topic);
  const c = s.theme.colors;
  const heading = s.theme.fonts.heading;

  const isCover = spec.kind === 'cover' || spec.kind === 'closing';
  const background = isCover ? s.coverBg : spec.kind === 'section' ? s.sectionBg : s.contentBg;
  const dark = isDark(bgColor(background));
  const decor = decorate(isCover || spec.kind === 'section' ? s.coverDecor : s.contentDecor, s, W, H, dark);

  const L = s.contentDecor.includes('sidebar') && !isCover ? 0.1 : 0.07;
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
    timeline: [],
    notes: '',
    transition: { kind: 'none', durationMs: 500 },
    advance: { onClick: true },
  };
}

/** Entrance for every non-decor element in reading order, plus the style's transition. */
function addMotion(slide: Slide, s: DesignStyle, first: boolean) {
  const def = getEffect(s.entrance);
  if (def) {
    const content = slide.elements
      .filter((e) => !e.name.startsWith('Decor'))
      .slice()
      .sort((a, b) => (Math.abs(a.y - b.y) > 40 ? a.y - b.y : a.x - b.x));
    slide.timeline = content.map(
      (el, i): AnimationStep => ({
        id: uid(),
        elementId: el.id,
        type: 'entrance',
        effect: def.id,
        trigger: i === 0 ? 'afterPrev' : 'withPrev',
        delayMs: i === 0 ? 0 : 120,
        durationMs: def.durationMs,
        ...(def.defaultDirection ? { direction: def.defaultDirection } : {}),
      }),
    );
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
  deck.slides = pickSlides(bp, o.slideCount).map((spec) => buildSlide(spec, deck, style, topic));
  if (o.animate) deck.slides.forEach((sl, i) => addMotion(sl, style, i === 0));
  return deck;
}
