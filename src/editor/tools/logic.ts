import type { Presentation, Size, SlideElement } from '../../model/types';

// ------------------------------------------------------------------ Find & replace
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Replace text inside HTML text nodes only (tags and attributes are never touched). */
export function replaceInHtml(html: string, find: string, replacement: string, matchCase = false): { html: string; count: number } {
  if (!find) return { html, count: 0 };
  const re = new RegExp(escapeRe(find), matchCase ? 'g' : 'gi');
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild!;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let count = 0;
  while (walker.nextNode()) {
    const n = walker.currentNode;
    const text = n.textContent ?? '';
    const matches = text.match(re);
    if (!matches) continue;
    count += matches.length;
    n.textContent = text.replace(re, replacement);
  }
  return { html: count ? root.innerHTML : html, count };
}

/** Plain text of rich HTML; paragraphs and list items are separated by a space. */
export const htmlText = (html: string) =>
  (new DOMParser().parseFromString(`<div>${html.replace(/<\/(p|li|h[1-6]|div)>|<br\s*\/?>/gi, '$& ')}</div>`, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim();

export interface FindResult {
  slideIndex: number;
  slideId: string;
  elementId: string | null; // null = speaker notes
  where: string;
  snippet: string;
  count: number;
}

function textsOf(el: SlideElement): string[] {
  if (el.type === 'text') return [el.html];
  if (el.type === 'shape' && el.html) return [el.html];
  if (el.type === 'table') return el.rows.flat().map((c) => c.html);
  if (el.type === 'group') return el.children.flatMap(textsOf);
  return [];
}

export function findInDeck(deck: Presentation, query: string, matchCase = false): FindResult[] {
  if (!query.trim()) return [];
  const re = new RegExp(escapeRe(query), matchCase ? 'g' : 'gi');
  const out: FindResult[] = [];
  const snippetOf = (text: string) => {
    const i = text.search(new RegExp(escapeRe(query), matchCase ? '' : 'i'));
    const start = Math.max(0, i - 24);
    return `${start > 0 ? '…' : ''}${text.slice(start, i + query.length + 32).trim()}${i + query.length + 32 < text.length ? '…' : ''}`;
  };
  deck.slides.forEach((slide, slideIndex) => {
    for (const el of slide.elements) {
      const text = textsOf(el).map(htmlText).join(' ');
      const count = text.match(re)?.length ?? 0;
      if (count) out.push({ slideIndex, slideId: slide.id, elementId: el.id, where: el.name, snippet: snippetOf(text), count });
    }
    const n = slide.notes.match(re)?.length ?? 0;
    if (n) out.push({ slideIndex, slideId: slide.id, elementId: null, where: 'Speaker notes', snippet: snippetOf(slide.notes), count: n });
  });
  return out;
}

/** Replace in every text box, shape, table cell and speaker note. Mutates a draft deck. */
export function replaceInDeck(d: Presentation, query: string, replacement: string, matchCase = false): number {
  let total = 0;
  const fix = (el: SlideElement) => {
    if (el.type === 'text' || (el.type === 'shape' && el.html)) {
      const r = replaceInHtml(el.html ?? '', query, replacement, matchCase);
      if (r.count) {
        el.html = r.html;
        total += r.count;
      }
    } else if (el.type === 'table') {
      for (const cell of el.rows.flat()) {
        const r = replaceInHtml(cell.html, query, replacement, matchCase);
        if (r.count) {
          cell.html = r.html;
          total += r.count;
        }
      }
    } else if (el.type === 'group') el.children.forEach(fix);
  };
  const re = new RegExp(escapeRe(query), matchCase ? 'g' : 'gi');
  for (const slide of d.slides) {
    slide.elements.forEach(fix);
    const n = slide.notes.match(re)?.length ?? 0;
    if (n) {
      slide.notes = slide.notes.replace(re, replacement);
      total += n;
    }
  }
  return total;
}

// ------------------------------------------------------------------ Align & distribute
export type AlignMode = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom' | 'distributeH' | 'distributeV';

/**
 * New positions for aligning elements: one element aligns to the page; several align to the
 * box around the selection. Distribute spaces 3+ elements evenly.
 */
export function alignPositions(els: Pick<SlideElement, 'id' | 'x' | 'y' | 'w' | 'h'>[], mode: AlignMode, page: Size): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  if (!els.length) return out;
  const box =
    els.length === 1
      ? { x0: 0, y0: 0, x1: page.w, y1: page.h }
      : { x0: Math.min(...els.map((e) => e.x)), y0: Math.min(...els.map((e) => e.y)), x1: Math.max(...els.map((e) => e.x + e.w)), y1: Math.max(...els.map((e) => e.y + e.h)) };
  if (mode === 'distributeH' || mode === 'distributeV') {
    if (els.length < 3) return out;
    const horiz = mode === 'distributeH';
    const sorted = [...els].sort((a, b) => (horiz ? a.x - b.x : a.y - b.y));
    const span = horiz ? box.x1 - box.x0 : box.y1 - box.y0;
    const used = sorted.reduce((s, e) => s + (horiz ? e.w : e.h), 0);
    const gap = (span - used) / (sorted.length - 1);
    let pos = horiz ? box.x0 : box.y0;
    for (const e of sorted) {
      out[e.id] = horiz ? { x: Math.round(pos), y: e.y } : { x: e.x, y: Math.round(pos) };
      pos += (horiz ? e.w : e.h) + gap;
    }
    return out;
  }
  for (const e of els) {
    let { x, y } = e;
    if (mode === 'left') x = box.x0;
    if (mode === 'center') x = (box.x0 + box.x1) / 2 - e.w / 2;
    if (mode === 'right') x = box.x1 - e.w;
    if (mode === 'top') y = box.y0;
    if (mode === 'middle') y = (box.y0 + box.y1) / 2 - e.h / 2;
    if (mode === 'bottom') y = box.y1 - e.h;
    out[e.id] = { x: Math.round(x), y: Math.round(y) };
  }
  return out;
}

// ------------------------------------------------------------------ Copy style (format painter)
export type CopiedStyle = Partial<Record<string, unknown>> & { from: SlideElement['type'] };

export function extractStyle(el: SlideElement): CopiedStyle {
  const s: CopiedStyle = { from: el.type, opacity: el.opacity, effects: el.effects ? structuredClone(el.effects) : undefined };
  if ('style' in el && el.style) s.style = structuredClone(el.style);
  if (el.type === 'shape') Object.assign(s, { fill: el.fill, stroke: el.stroke, strokeWidth: el.strokeWidth });
  if (el.type === 'line') Object.assign(s, { stroke: el.stroke, strokeWidth: el.strokeWidth, dash: el.dash });
  if (el.type === 'image') Object.assign(s, { filters: el.filters ? { ...el.filters } : undefined, radius: el.radius });
  if (el.type === 'table') Object.assign(s, { headerFill: el.headerFill, headerColor: el.headerColor, bandFill: el.bandFill, borderColor: el.borderColor });
  return s;
}

/** Apply what makes sense for the target's type (text style goes to anything with text). */
export function applyStyle(el: SlideElement, s: CopiedStyle) {
  if (s.opacity != null) el.opacity = s.opacity as number;
  el.effects = s.effects ? structuredClone(s.effects) as SlideElement['effects'] : undefined;
  const target = el as unknown as Record<string, unknown>;
  if (s.style && 'style' in el && el.style) target.style = { ...structuredClone(s.style as object) };
  const same = (keys: string[]) => keys.forEach((k) => s[k] !== undefined && (target[k] = structuredClone(s[k])));
  if (el.type === 'shape' && (s.from === 'shape' || s.from === 'line')) same(s.from === 'shape' ? ['fill', 'stroke', 'strokeWidth'] : ['stroke', 'strokeWidth']);
  if (el.type === 'line' && (s.from === 'line' || s.from === 'shape')) same(['stroke', 'strokeWidth', ...(s.from === 'line' ? ['dash'] : [])]);
  if (el.type === 'image' && s.from === 'image') same(['filters', 'radius']);
  if (el.type === 'table' && s.from === 'table') same(['headerFill', 'headerColor', 'bandFill', 'borderColor']);
}

// ------------------------------------------------------------------ Magic Resize
/**
 * Fit a deck into a new slide size: everything scales uniformly (so nothing distorts) and
 * is centred. Font sizes, strokes and shadows scale too. Returns a new deck object.
 */
export function resizeDeck(deck: Presentation, size: Size): Presentation {
  const W = deck.size.w;
  const H = deck.size.h;
  const s = Math.min(size.w / W, size.h / H);
  const r = (v: number) => Math.round(v * 10) / 10;
  const edge = 2;
  /** Scale the element's look (fonts, strokes, shadows); children follow their group. */
  const fit = (el: SlideElement, place?: (e: SlideElement) => void) => {
    const ox = el.x;
    const oy = el.y;
    if (place) place(el);
    else {
      // Full-bleed shapes (backgrounds, bars) stretch to the new edges on the axis they span;
      // everything else scales uniformly and keeps its relative position, so the layout
      // spreads across the new format instead of shrinking into a letterbox.
      const spanX = el.x <= edge && el.x + el.w >= W - edge;
      const spanY = el.y <= edge && el.y + el.h >= H - edge;
      const nw = spanX ? size.w + (el.w - W) * s : el.w * s;
      const nh = spanY ? size.h + (el.h - H) * s : el.h * s;
      const cx = spanX ? size.w / 2 + (el.x + el.w / 2 - W / 2) * s : ((el.x + el.w / 2) / W) * size.w;
      const cy = spanY ? size.h / 2 + (el.y + el.h / 2 - H / 2) * s : ((el.y + el.h / 2) / H) * size.h;
      el.w = r(nw);
      el.h = r(nh);
      // Keep anything that was on the slide on the slide.
      const inX = ox >= -edge && ox + (nw / s) <= W + edge;
      const inY = oy >= -edge && oy + (nh / s) <= H + edge;
      let x = cx - nw / 2;
      let y = cy - nh / 2;
      if (inX && !spanX) x = Math.min(Math.max(0, x), Math.max(0, size.w - nw));
      if (inY && !spanY) y = Math.min(Math.max(0, y), Math.max(0, size.h - nh));
      // Edge-anchored pieces (top bars, footers, side strips) stay on their edge.
      if (!spanX && ox <= edge && ox >= -edge) x = 0;
      else if (!spanX && Math.abs(ox + nw / s - W) <= edge) x = size.w - nw;
      if (!spanY && oy <= edge && oy >= -edge) y = 0;
      else if (!spanY && Math.abs(oy + nh / s - H) <= edge) y = size.h - nh;
      el.x = r(x);
      el.y = r(y);
    }
    const any = el as unknown as Record<string, unknown> & { style?: { fontSize: number; letterSpacing?: number } };
    if (any.style?.fontSize) any.style.fontSize = Math.max(6, Math.round(any.style.fontSize * s));
    if (el.type === 'shape' || el.type === 'line') el.strokeWidth = r(el.strokeWidth * s);
    if (el.type === 'image' && el.radius) el.radius = r(el.radius * s);
    if (el.effects?.shadow) {
      el.effects.shadow.x *= s;
      el.effects.shadow.y *= s;
      el.effects.shadow.blur *= s;
    }
    if (el.type === 'group') {
      const gx = el.x;
      const gy = el.y;
      el.children.forEach((c) =>
        fit(c, (k) => {
          k.x = r(gx + (k.x - ox) * s);
          k.y = r(gy + (k.y - oy) * s);
          k.w = r(k.w * s);
          k.h = r(k.h * s);
        }),
      );
    }
  };
  const out = structuredClone(deck);
  out.size = { ...size };
  out.slides.forEach((sl) => sl.elements.forEach((e) => fit(e)));
  out.layouts.forEach((l) => [...l.placeholders, ...l.elements].forEach((e) => fit(e)));
  out.masters.forEach((m) => m.elements.forEach((e) => fit(e)));
  for (const sl of out.slides) for (const st of sl.timeline) if (st.distance) st.distance = Math.round(st.distance * s);
  return out;
}

// ------------------------------------------------------------------ Brand Kit
export interface BrandKitLike {
  colors: string[];
  headingFont: string;
  bodyFont: string;
}

/** Re-theme a deck with brand colours and fonts (old theme fonts/colours are swapped). */
export function applyBrandToDeck(d: Presentation, kit: BrandKitLike) {
  const old = d.theme;
  const c = kit.colors.filter(Boolean);
  const pick = (i: number, fallback: string) => c[i] ?? fallback;
  const map = new Map<string, string>();
  (['accent1', 'accent2', 'accent3', 'accent4'] as const).forEach((k, i) => {
    const nv = pick(i, old.colors[k]);
    map.set(old.colors[k].toLowerCase(), nv);
  });
  const recolor = (v: string | undefined) => (v ? map.get(v.toLowerCase()) ?? v : v);
  const refont = (f: string) => (f === old.fonts.heading ? kit.headingFont : f === old.fonts.body ? kit.bodyFont : f);
  const fix = (el: SlideElement) => {
    const any = el as unknown as { style?: { fontFamily: string; color: string } };
    if (any.style) {
      any.style.fontFamily = refont(any.style.fontFamily);
      any.style.color = recolor(any.style.color) ?? any.style.color;
    }
    if (el.type === 'shape') {
      el.fill = recolor(el.fill) ?? el.fill;
      el.stroke = recolor(el.stroke) ?? el.stroke;
    }
    if (el.type === 'line') el.stroke = recolor(el.stroke) ?? el.stroke;
    if (el.type === 'table') el.headerFill = recolor(el.headerFill);
    if (el.type === 'chart') el.series.forEach((s) => (s.color = recolor(s.color)));
    if (el.type === 'icon') el.color = recolor(el.color) ?? el.color;
    if (el.type === 'group') el.children.forEach(fix);
  };
  d.slides.forEach((s) => s.elements.forEach(fix));
  d.layouts.forEach((l) => [...l.placeholders, ...l.elements].forEach(fix));
  d.theme = {
    ...old,
    colors: { ...old.colors, accent1: pick(0, old.colors.accent1), accent2: pick(1, old.colors.accent2), accent3: pick(2, old.colors.accent3), accent4: pick(3, old.colors.accent4) },
    fonts: { heading: kit.headingFont, body: kit.bodyFont },
  };
}
