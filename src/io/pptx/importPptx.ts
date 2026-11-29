import JSZip from 'jszip';
import { createPresentation, uid } from '../../model/factories';
import type {
  AnimationStep,
  ChartElement,
  AnimationTrigger,
  Background,
  Direction,
  ImageElement,
  LineElement,
  PlaceholderRole,
  Presentation,
  ShapeElement,
  ShapeKind,
  Slide,
  SlideElement,
  TableCell,
  TableElement,
  TextElement,
  TextStyle,
  Theme,
  Transition,
  TransitionKind,
} from '../../model/types';
import { emuToPx, ptToPx } from './units';

/**
 * PowerPoint (.pptx) importer. Parses the Office Open XML package directly:
 * presentation → slides (+ layout + master inheritance) → SlideCraft elements.
 */

export interface ImportResult {
  deck: Presentation;
  warnings: string[];
}
export interface ImportOptions {
  /** Store a picture and return its src (default: the browser's asset library). */
  saveImage?: (blob: Blob, name: string) => Promise<string>;
  title?: string;
}

// ------------------------------------------------------------------ XML helpers (namespace-agnostic)
type El = Element;
const kids = (el: El | null | undefined, name: string): El[] =>
  el ? Array.from(el.children).filter((c) => c.localName === name) : [];
const kid = (el: El | null | undefined, name: string): El | null => (el ? kids(el, name)[0] ?? null : null);
const path = (el: El | null | undefined, ...names: string[]): El | null => {
  let cur: El | null | undefined = el;
  for (const n of names) cur = kid(cur, n);
  return cur ?? null;
};
const desc = (el: El | null | undefined, name: string): El | null => {
  if (!el) return null;
  const all = el.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) if (all[i].localName === name) return all[i];
  return null;
};
const num = (v: string | null | undefined, d = 0) => (v == null || v === '' || isNaN(Number(v)) ? d : Number(v));
const attr = (el: El | null | undefined, name: string) => {
  if (!el) return null;
  if (el.hasAttribute(name)) return el.getAttribute(name);
  // r:embed / r:id style attributes
  for (const a of Array.from(el.attributes)) if (a.localName === name) return a.value;
  return null;
};
const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function parseXml(text: string): Document {
  return new DOMParser().parseFromString(text, 'application/xml');
}

function resolvePath(base: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = base.split('/');
  parts.pop();
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

interface Rel {
  target: string;
  type: string;
  external: boolean;
}

class Package {
  private cache = new Map<string, Document | null>();
  constructor(public zip: JSZip) {}

  async xml(p: string): Promise<Document | null> {
    if (this.cache.has(p)) return this.cache.get(p)!;
    const f = this.zip.file(p);
    const doc = f ? parseXml(await f.async('string')) : null;
    this.cache.set(p, doc);
    return doc;
  }

  async rels(p: string): Promise<Map<string, Rel>> {
    const dir = p.split('/').slice(0, -1).join('/');
    const file = p.split('/').pop();
    const doc = await this.xml(`${dir}/_rels/${file}.rels`);
    const out = new Map<string, Rel>();
    if (!doc) return out;
    for (const r of Array.from(doc.getElementsByTagName('*')).filter((e) => e.localName === 'Relationship')) {
      const external = r.getAttribute('TargetMode') === 'External';
      const target = r.getAttribute('Target') ?? '';
      out.set(r.getAttribute('Id') ?? '', {
        target: external ? target : resolvePath(p, target),
        type: (r.getAttribute('Type') ?? '').split('/').pop() ?? '',
        external,
      });
    }
    return out;
  }
}

// ------------------------------------------------------------------ Colours
interface ThemeInfo {
  colors: Record<string, string>; // dk1, lt1, dk2, lt2, accent1..6, hlink, folHlink
  major: string;
  minor: string;
}
type ClrMap = Record<string, string>;

function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
const rgbToHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const hue = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255];
}

class Colors {
  constructor(
    private theme: ThemeInfo,
    private map: ClrMap,
  ) {}

  /** A theme colour by scheme name, honouring the colour map (tx1 → dk1 …). */
  scheme(key: string): string | undefined {
    return this.theme.colors[this.map[key] ?? key];
  }

  /** Resolve a colour element (srgbClr, schemeClr, sysClr, prstClr) with its modifiers. */
  resolve(c: El | null, ph?: string): { hex: string; alpha: number } | null {
    if (!c) return null;
    let hex: string | null = null;
    switch (c.localName) {
      case 'srgbClr':
        hex = '#' + (attr(c, 'val') ?? '000000');
        break;
      case 'sysClr':
        hex = '#' + (attr(c, 'lastClr') ?? (attr(c, 'val') === 'window' ? 'FFFFFF' : '000000'));
        break;
      case 'prstClr': {
        const named: Record<string, string> = { black: '#000000', white: '#ffffff', red: '#ff0000', blue: '#0000ff', green: '#008000', yellow: '#ffff00', gray: '#808080' };
        hex = named[attr(c, 'val') ?? ''] ?? '#000000';
        break;
      }
      case 'schemeClr': {
        let key = attr(c, 'val') ?? 'tx1';
        if (key === 'phClr' && ph) key = ph;
        key = this.map[key] ?? key;
        hex = this.theme.colors[key] ?? null;
        break;
      }
      case 'scrgbClr':
        hex = rgbToHex(num(attr(c, 'r')) / 100000 * 255, num(attr(c, 'g')) / 100000 * 255, num(attr(c, 'b')) / 100000 * 255);
        break;
    }
    if (!hex) return null;
    let [r, g, b] = hexToRgb(hex);
    let alpha = 1;
    for (const m of Array.from(c.children)) {
      const v = num(attr(m, 'val')) / 100000;
      if (m.localName === 'alpha') alpha = v;
      else if (m.localName === 'tint') [r, g, b] = [r + (255 - r) * (1 - v), g + (255 - g) * (1 - v), b + (255 - b) * (1 - v)];
      else if (m.localName === 'shade') [r, g, b] = [r * v, g * v, b * v];
      else if (m.localName === 'lumMod' || m.localName === 'lumOff') {
        const [h, s, l] = rgbToHsl(r, g, b);
        const nl = m.localName === 'lumMod' ? l * v : l + v;
        [r, g, b] = hslToRgb(h, s, Math.max(0, Math.min(1, nl)));
      }
    }
    return { hex: rgbToHex(r, g, b), alpha };
  }

  /** First colour inside a fill container (solidFill, or the first gradient stop). */
  fill(spPrLike: El | null): { hex: string; alpha: number } | 'none' | null {
    if (!spPrLike) return null;
    if (kid(spPrLike, 'noFill')) return 'none';
    const solid = kid(spPrLike, 'solidFill');
    if (solid) return this.resolve(solid.firstElementChild);
    const grad = kid(spPrLike, 'gradFill');
    if (grad) return this.resolve(desc(grad, 'gs')?.firstElementChild ?? null);
    return null;
  }
}

// ------------------------------------------------------------------ Shape geometry
const GEOMETRY: Record<string, ShapeKind> = {
  rect: 'rect', roundRect: 'roundRect', snipRoundRect: 'roundRect', round2SameRect: 'roundRect', flowChartAlternateProcess: 'roundRect',
  ellipse: 'ellipse', flowChartConnector: 'ellipse', donut: 'ellipse',
  triangle: 'triangle', rtTriangle: 'rightTriangle', diamond: 'diamond', flowChartDecision: 'diamond',
  pentagon: 'pentagon', homePlate: 'pentagon', hexagon: 'hexagon', star5: 'star5', star4: 'star5', star6: 'star5',
  rightArrow: 'arrowRight', leftArrow: 'arrowLeft', chevron: 'chevron', parallelogram: 'parallelogram',
  heart: 'heart', wedgeRectCallout: 'callout', wedgeRoundRectCallout: 'callout', wedgeEllipseCallout: 'callout', cloudCallout: 'cloud', cloud: 'cloud',
};

interface Xfrm {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  flipH: boolean;
  flipV: boolean;
}
type Transform = (x: Xfrm) => Xfrm;
const identity: Transform = (x) => x;

function readXfrm(x: El | null): Xfrm | null {
  if (!x) return null;
  const off = kid(x, 'off');
  const ext = kid(x, 'ext');
  if (!off || !ext) return null;
  return {
    x: emuToPx(num(attr(off, 'x'))),
    y: emuToPx(num(attr(off, 'y'))),
    w: emuToPx(num(attr(ext, 'cx'))),
    h: emuToPx(num(attr(ext, 'cy'))),
    rot: num(attr(x, 'rot')) / 60000,
    flipH: attr(x, 'flipH') === '1',
    flipV: attr(x, 'flipV') === '1',
  };
}

// ------------------------------------------------------------------ Placeholders & text styles
interface PhInfo {
  type: string;
  idx: string | null;
  xfrm: Xfrm | null;
  lstStyle: El | null;
  bodyPr: El | null;
}

function phOf(sp: El): { type: string; idx: string | null } | null {
  const ph = desc(kid(sp, 'nvSpPr') ?? kid(sp, 'nvPicPr') ?? sp, 'ph');
  if (!ph) return null;
  return { type: attr(ph, 'type') ?? 'body', idx: attr(ph, 'idx') };
}

function collectPlaceholders(tree: El | null): PhInfo[] {
  const out: PhInfo[] = [];
  if (!tree) return out;
  for (const sp of kids(tree, 'sp')) {
    const ph = phOf(sp);
    if (!ph) continue;
    out.push({ ...ph, xfrm: readXfrm(path(sp, 'spPr', 'xfrm')), lstStyle: path(sp, 'txBody', 'lstStyle'), bodyPr: path(sp, 'txBody', 'bodyPr') });
  }
  return out;
}

const roleOf = (t: string): PlaceholderRole | undefined =>
  t === 'title' || t === 'ctrTitle' ? 'title' : t === 'subTitle' ? 'subtitle' : t === 'body' || t === 'obj' ? 'body' : undefined;

const sameFamily = (a: string, b: string) => {
  const fam = (t: string) => (t === 'ctrTitle' ? 'title' : t === 'obj' ? 'body' : t);
  return fam(a) === fam(b);
};

function findPh(list: PhInfo[], ph: { type: string; idx: string | null }): PhInfo | undefined {
  return (
    (ph.idx != null ? list.find((p) => p.idx === ph.idx) : undefined) ??
    list.find((p) => p.type === ph.type) ??
    list.find((p) => sameFamily(p.type, ph.type))
  );
}

interface TextDefaults {
  sizePx?: number;
  color?: string;
  font?: string;
  bold?: boolean;
  align?: TextStyle['align'];
  bullet?: boolean;
}

// ------------------------------------------------------------------ Slide context
interface Ctx {
  pkg: Package;
  colors: Colors;
  theme: ThemeInfo;
  partPath: string;
  rels: Map<string, Rel>;
  layoutPh: PhInfo[];
  masterPh: PhInfo[];
  masterTx: El | null; // p:txStyles
  saveImage: (blob: Blob, name: string) => Promise<string>;
  warn: (m: string) => void;
  idMap: Map<string, string>; // PowerPoint shape id → element id
  imageCache: Map<string, string>;
}

function levelProps(lst: El | null, lvl: number): El | null {
  return lst ? kid(lst, `lvl${lvl + 1}pPr`) : null;
}

function defaultsFrom(pPr: El | null, ctx: Ctx): TextDefaults {
  if (!pPr) return {};
  const d: TextDefaults = {};
  const rPr = kid(pPr, 'defRPr');
  if (rPr) {
    if (attr(rPr, 'sz')) d.sizePx = ptToPx(num(attr(rPr, 'sz')) / 100);
    const c = ctx.colors.fill(rPr);
    if (c && c !== 'none') d.color = c.hex;
    const latin = attr(kid(rPr, 'latin'), 'typeface');
    if (latin) d.font = latin;
    if (attr(rPr, 'b') != null) d.bold = attr(rPr, 'b') === '1';
  }
  const algn = attr(pPr, 'algn');
  if (algn) d.align = algn === 'ctr' ? 'center' : algn === 'r' ? 'right' : algn === 'just' ? 'justify' : 'left';
  if (kid(pPr, 'buNone')) d.bullet = false;
  else if (kid(pPr, 'buChar') || kid(pPr, 'buAutoNum')) d.bullet = true;
  return d;
}

/** Merge text defaults from master txStyles → master placeholder → layout placeholder → slide. */
function inheritedDefaults(ctx: Ctx, ph: { type: string; idx: string | null } | null, lvl: number, ownLst: El | null): TextDefaults {
  const chain: (El | null)[] = [];
  const t = ph?.type;
  const txStyleName = !ph ? 'otherStyle' : t === 'title' || t === 'ctrTitle' ? 'titleStyle' : t === 'body' || t === 'subTitle' || t === 'obj' ? 'bodyStyle' : 'otherStyle';
  chain.push(levelProps(kid(ctx.masterTx, txStyleName), lvl));
  if (ph) {
    chain.push(levelProps(findPh(ctx.masterPh, ph)?.lstStyle ?? null, lvl));
    chain.push(levelProps(findPh(ctx.layoutPh, ph)?.lstStyle ?? null, lvl));
  }
  chain.push(levelProps(ownLst, lvl));
  return chain.reduce<TextDefaults>((acc, p) => ({ ...acc, ...Object.fromEntries(Object.entries(defaultsFrom(p, ctx)).filter(([, v]) => v !== undefined)) }), {});
}

interface ParsedText {
  html: string;
  style: TextStyle;
  hasText: boolean;
  insets: { l: number; t: number; r: number; b: number };
}

function parseText(txBody: El | null, ctx: Ctx, ph: { type: string; idx: string | null } | null, styleRef: El | null): ParsedText | null {
  if (!txBody) return null;
  const bodyPr = kid(txBody, 'bodyPr');
  const inheritedBody = ph ? findPh(ctx.layoutPh, ph)?.bodyPr ?? findPh(ctx.masterPh, ph)?.bodyPr ?? null : null;
  const anchor = attr(bodyPr, 'anchor') ?? attr(inheritedBody, 'anchor') ?? (ph && (ph.type === 'title' || ph.type === 'ctrTitle') ? 'ctr' : 't');
  const fontScale = num(attr(path(bodyPr, 'normAutofit'), 'fontScale'), 100000) / 100000;
  const lnReduction = num(attr(path(bodyPr, 'normAutofit'), 'lnSpcReduction'), 0) / 100000;
  const ins = (n: string, d: number) => emuToPx(num(attr(bodyPr, n) ?? attr(inheritedBody, n), d));
  const insets = { l: ins('lIns', 91440), t: ins('tIns', 45720), r: ins('rIns', 91440), b: ins('bIns', 45720) };
  const ownLst = kid(txBody, 'lstStyle');
  const fontRefColor = styleRef ? ctx.colors.resolve(path(styleRef, 'fontRef')?.firstElementChild ?? null) : null;

  let first: { size: number; color: string; font: string; bold: boolean; italic: boolean; align: TextStyle['align']; lineHeight: number } | null = null;
  let hasText = false;
  const blocks: { html: string; bullet: 'ul' | 'ol' | null; lvl: number }[] = [];

  for (const p of kids(txBody, 'p')) {
    const pPr = kid(p, 'pPr');
    const lvl = num(attr(pPr, 'lvl'));
    const inh = inheritedDefaults(ctx, ph, lvl, ownLst);
    const own = defaultsFrom(pPr, ctx);
    const align = own.align ?? inh.align ?? 'left';
    let bullet: 'ul' | 'ol' | null = null;
    if (kid(pPr, 'buAutoNum')) bullet = 'ol';
    else if (kid(pPr, 'buChar')) bullet = 'ul';
    else if (!kid(pPr, 'buNone') && inh.bullet && ph && ph.type !== 'title' && ph.type !== 'ctrTitle' && ph.type !== 'subTitle') bullet = 'ul';
    const spc = attr(path(pPr, 'lnSpc', 'spcPct'), 'val');
    const lineHeight = spc ? (num(spc) / 100000) * 1.2 * (1 - lnReduction) : 1.2;

    let html = '';
    const runEls = Array.from(p.children).filter((c) => c.localName === 'r' || c.localName === 'br' || c.localName === 'fld');
    for (const r of runEls) {
      if (r.localName === 'br') {
        html += '<br>';
        continue;
      }
      const text = kid(r, 't')?.textContent ?? '';
      if (!text) continue;
      hasText = true;
      const rPr = kid(r, 'rPr');
      const size = attr(rPr, 'sz') ? ptToPx(num(attr(rPr, 'sz')) / 100) : inh.sizePx ?? ptToPx(18);
      const fc = ctx.colors.fill(rPr);
      const color = fc && fc !== 'none' ? fc.hex : inh.color ?? fontRefColor?.hex ?? ctx.colors.scheme('tx1') ?? '#000000';
      let font = attr(kid(rPr, 'latin'), 'typeface') ?? inh.font ?? (ph && (ph.type === 'title' || ph.type === 'ctrTitle') ? '+mj-lt' : '+mn-lt');
      if (font === '+mj-lt') font = ctx.theme.major;
      if (font === '+mn-lt') font = ctx.theme.minor;
      const bold = attr(rPr, 'b') != null ? attr(rPr, 'b') === '1' : !!inh.bold;
      const italic = attr(rPr, 'i') === '1';
      const underline = !!attr(rPr, 'u') && attr(rPr, 'u') !== 'none';
      const strike = !!attr(rPr, 'strike') && attr(rPr, 'strike') !== 'noStrike';
      if (!first) first = { size: size * fontScale, color, font, bold, italic, align, lineHeight };
      let piece = escapeHtml(text);
      // Element-level style carries the first run's look; only differences become marks.
      if (bold && !first.bold) piece = `<strong>${piece}</strong>`;
      if (italic && !first.italic) piece = `<em>${piece}</em>`;
      if (underline) piece = `<u>${piece}</u>`;
      if (strike) piece = `<s>${piece}</s>`;
      const link = attr(kid(rPr, 'hlinkClick'), 'id');
      const rel = link ? ctx.rels.get(link) : undefined;
      if (rel?.external) piece = `<a href="${escapeHtml(rel.target)}">${piece}</a>`;
      html += piece;
    }
    blocks.push({ html: `<p>${html}</p>`, bullet, lvl });
    if (!first) {
      const endSz = attr(kid(p, 'endParaRPr'), 'sz');
      if (endSz) first = { size: ptToPx(num(endSz) / 100) * fontScale, color: inh.color ?? '#000000', font: ctx.theme.minor, bold: false, italic: false, align, lineHeight };
    }
  }

  // Group consecutive bullet paragraphs into lists.
  let html = '';
  for (let i = 0; i < blocks.length; ) {
    const b = blocks[i];
    if (!b.bullet) {
      html += b.html;
      i++;
      continue;
    }
    const tag = b.bullet;
    html += `<${tag}>`;
    while (i < blocks.length && blocks[i].bullet === tag) {
      html += `<li>${blocks[i].html}</li>`;
      i++;
    }
    html += `</${tag}>`;
  }

  const f = first ?? { size: ptToPx(18), color: ctx.theme.colors.dk1 ?? '#000000', font: ctx.theme.minor, bold: false, italic: false, align: 'left' as const, lineHeight: 1.2 };
  return {
    html: hasText ? html : '',
    hasText,
    insets,
    style: {
      fontFamily: f.font,
      fontSize: Math.max(6, Math.round(f.size)),
      color: f.color,
      bold: f.bold,
      italic: f.italic,
      align: f.align,
      verticalAlign: anchor === 'ctr' ? 'middle' : anchor === 'b' ? 'bottom' : 'top',
      lineHeight: Math.round(f.lineHeight * 100) / 100,
      letterSpacing: 0,
    },
  };
}

// ------------------------------------------------------------------ Element conversion
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff' };

async function loadImage(ctx: Ctx, relId: string | null): Promise<string | null> {
  if (!relId) return null;
  const rel = ctx.rels.get(relId);
  if (!rel || rel.external) return null;
  const cached = ctx.imageCache.get(rel.target);
  if (cached) return cached;
  const ext = rel.target.split('.').pop()?.toLowerCase() ?? '';
  const mime = MIME[ext];
  if (!mime) {
    ctx.warn(`Some pictures use a format browsers can't show (.${ext}) and were replaced with placeholders.`);
    return null;
  }
  const file = ctx.pkg.zip.file(rel.target);
  if (!file) return null;
  const blob = new Blob([await file.async('arraybuffer')], { type: mime });
  const src = await ctx.saveImage(blob, rel.target.split('/').pop() ?? 'image');
  ctx.imageCache.set(rel.target, src);
  return src;
}

function placeholderBox(name: string, x: Xfrm, label: string): ShapeElement {
  return {
    id: uid(), type: 'shape', name, shape: 'rect', x: x.x, y: x.y, w: Math.max(20, x.w), h: Math.max(20, x.h), rotation: x.rot, opacity: 1,
    fill: '#f1f5f9', stroke: '#94a3b8', strokeWidth: 2, html: `<p>${escapeHtml(label)}</p>`,
    style: { fontFamily: 'Inter', fontSize: 28, color: '#64748b', align: 'center', verticalAlign: 'middle', lineHeight: 1.2, letterSpacing: 0 },
  };
}

function lineFrom(x: Xfrm, ln: El | null, ctx: Ctx, name: string, styleRef: El | null): LineElement {
  const x1 = x.flipH ? x.x + x.w : x.x;
  const y1 = x.flipV ? x.y + x.h : x.y;
  const x2 = x.flipH ? x.x : x.x + x.w;
  const y2 = x.flipV ? x.y : x.y + x.h;
  const len = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + x.rot;
  const c = ctx.colors.fill(ln);
  const color = c && c !== 'none' ? c.hex : ctx.colors.resolve(path(styleRef, 'lnRef')?.firstElementChild ?? null)?.hex ?? '#000000';
  const dash = attr(kid(ln, 'prstDash'), 'val') ?? 'solid';
  const type = (n: string) => (attr(kid(ln, n), 'type') ?? 'none') !== 'none';
  return {
    id: uid(), type: 'line', name,
    x: (x1 + x2) / 2 - len / 2, y: (y1 + y2) / 2 - 20, w: len, h: 40,
    rotation: Math.round((((angle % 360) + 360) % 360) * 10) / 10, opacity: 1,
    stroke: color, strokeWidth: Math.max(1, emuToPx(num(attr(ln, 'w'), 12700))),
    dash: dash === 'solid' ? 'solid' : dash.toLowerCase().includes('dot') ? 'dot' : 'dash',
    startArrow: type('headEnd'), endArrow: type('tailEnd'),
  };
}

async function convertShape(sp: El, ctx: Ctx, tf: Transform): Promise<SlideElement[]> {
  const cNvPr = path(sp, 'nvSpPr', 'cNvPr');
  const name = attr(cNvPr, 'name') ?? 'Shape';
  if (attr(cNvPr, 'hidden') === '1') return [];
  const ph = phOf(sp);
  const spPr = kid(sp, 'spPr');
  const styleRef = kid(sp, 'style');
  let x = readXfrm(kid(spPr, 'xfrm'));
  if (!x && ph) x = findPh(ctx.layoutPh, ph)?.xfrm ?? findPh(ctx.masterPh, ph)?.xfrm ?? null;
  if (!x) return [];
  x = tf(x);
  const prst = attr(kid(spPr, 'prstGeom'), 'prst') ?? (kid(spPr, 'custGeom') ? 'rect' : 'rect');

  if (prst === 'line' || prst.startsWith('straightConnector')) {
    const el = lineFrom(x, kid(spPr, 'ln'), ctx, name, styleRef);
    ctx.idMap.set(attr(cNvPr, 'id') ?? '', el.id);
    return [el];
  }

  // Fill: explicit, picture fill, or the theme style reference.
  let fill = ctx.colors.fill(spPr);
  const blip = path(spPr, 'blipFill', 'blip');
  if (!fill && styleRef && !ph) {
    const ref = path(styleRef, 'fillRef');
    if (num(attr(ref, 'idx')) > 0) fill = ctx.colors.resolve(ref?.firstElementChild ?? null);
  }
  const ln = kid(spPr, 'ln');
  let line = ln ? ctx.colors.fill(ln) : null;
  let lineW = ln ? emuToPx(num(attr(ln, 'w'), 12700)) : 0;
  if (!ln && styleRef && !ph) {
    const ref = path(styleRef, 'lnRef');
    if (num(attr(ref, 'idx')) > 0) {
      line = ctx.colors.resolve(ref?.firstElementChild ?? null);
      lineW = 2;
    }
  }
  const visibleFill = fill && fill !== 'none';
  const visibleLine = line && line !== 'none' && lineW > 0;
  const text = parseText(kid(sp, 'txBody'), ctx, ph, styleRef);
  const out: SlideElement[] = [];

  if (blip) {
    const src = await loadImage(ctx, attr(blip, 'embed'));
    if (src) out.push({ id: uid(), type: 'image', name, x: x.x, y: x.y, w: x.w, h: x.h, rotation: x.rot, opacity: 1, src, flipX: x.flipH, flipY: x.flipV } as ImageElement);
  }

  if (visibleFill || visibleLine) {
    const kind = GEOMETRY[prst] ?? 'rect';
    if (!GEOMETRY[prst] && prst !== 'rect') ctx.warn('Some special shapes were simplified to rectangles.');
    const el: ShapeElement = {
      id: uid(), type: 'shape', name, shape: kind, x: x.x, y: x.y, w: x.w, h: x.h, rotation: x.rot,
      // PowerPoint's fill transparency affects only the fill, not the outline or the text.
      opacity: 1,
      ...(visibleFill && (fill as { alpha: number }).alpha < 1 ? { fillOpacity: (fill as { alpha: number }).alpha } : {}),
      fill: visibleFill ? (fill as { hex: string }).hex : 'transparent',
      stroke: visibleLine ? (line as { hex: string }).hex : 'transparent',
      strokeWidth: visibleLine ? Math.max(1, lineW) : 0,
      ...(text?.hasText ? { html: text.html, style: text.style } : {}),
    };
    out.push(el);
  } else if (text && (text.hasText || ph)) {
    const role = ph ? roleOf(ph.type) : undefined;
    if (ph && !text.hasText && !role) return out; // empty date/footer/number placeholders
    const el: TextElement = {
      id: uid(), type: 'text', name, ...(role ? { placeholder: role } : {}),
      x: x.x + text.insets.l, y: x.y + text.insets.t,
      w: Math.max(10, x.w - text.insets.l - text.insets.r), h: Math.max(10, x.h - text.insets.t - text.insets.b),
      rotation: x.rot, opacity: 1, html: text.html, style: text.style,
    };
    out.push(el);
  }
  for (const el of out) ctx.idMap.set(attr(cNvPr, 'id') ?? '', el.id);
  return out;
}

async function convertPicture(pic: El, ctx: Ctx, tf: Transform): Promise<SlideElement[]> {
  const cNvPr = path(pic, 'nvPicPr', 'cNvPr');
  if (attr(cNvPr, 'hidden') === '1') return [];
  const ph = phOf(pic);
  let x = readXfrm(path(pic, 'spPr', 'xfrm'));
  if (!x && ph) x = findPh(ctx.layoutPh, ph)?.xfrm ?? findPh(ctx.masterPh, ph)?.xfrm ?? null;
  if (!x) return [];
  x = tf(x);
  const blipFill = kid(pic, 'blipFill');
  const src = await loadImage(ctx, attr(kid(blipFill, 'blip'), 'embed'));
  const name = attr(cNvPr, 'name') ?? 'Picture';
  if (!src) return [placeholderBox(name, x, 'Picture (format not supported)')];
  const rect = kid(blipFill, 'srcRect');
  const l = num(attr(rect, 'l')) / 100000, t = num(attr(rect, 't')) / 100000, r = num(attr(rect, 'r')) / 100000, b = num(attr(rect, 'b')) / 100000;
  const el: ImageElement = {
    id: uid(), type: 'image', name, x: x.x, y: x.y, w: x.w, h: x.h, rotation: x.rot, opacity: 1, src,
    ...(l || t || r || b ? { crop: { x: l, y: t, w: Math.max(0.01, 1 - l - r), h: Math.max(0.01, 1 - t - b) } } : { crop: { x: 0, y: 0, w: 1, h: 1 } }),
    ...(x.flipH ? { flipX: true } : {}),
    ...(x.flipV ? { flipY: true } : {}),
  };
  ctx.idMap.set(attr(cNvPr, 'id') ?? '', el.id);
  return [el];
}

/** Read a native PowerPoint chart (bar/column/line/area/pie/doughnut) into an editable chart. */
async function convertChart(frame: El, x: Xfrm, name: string, ctx: Ctx): Promise<ChartElement | null> {
  const relId = attr(desc(frame, 'chart'), 'id');
  const rel = relId ? ctx.rels.get(relId) : undefined;
  if (!rel || rel.external) return null;
  const doc = await ctx.pkg.xml(rel.target);
  const plot = desc(doc?.documentElement, 'plotArea');
  if (!plot) return null;
  const kinds: Record<string, ChartElement['chartType']> = { barChart: 'column', bar3DChart: 'column', lineChart: 'line', line3DChart: 'line', areaChart: 'area', area3DChart: 'area', pieChart: 'pie', pie3DChart: 'pie', doughnutChart: 'doughnut' };
  const group = Array.from(plot.children).find((c) => c.localName in kinds);
  if (!group) return null;
  let chartType = kinds[group.localName];
  if (chartType === 'column' && attr(kid(group, 'barDir'), 'val') === 'bar') chartType = 'bar';
  const points = (ref: El | null): string[] => {
    const multi = desc(ref, 'multiLvlStrCache');
    // Multi-level categories: the last <c:lvl> holds the outermost labels; the first holds the leaf labels.
    const cache = (multi && kid(multi, 'lvl')) ?? desc(ref, 'strCache') ?? desc(ref, 'numCache') ?? desc(ref, 'strLit') ?? desc(ref, 'numLit');
    const out: string[] = [];
    for (const pt of kids(cache, 'pt')) out[num(attr(pt, 'idx'))] = kid(pt, 'v')?.textContent ?? '';
    return Array.from(out, (v) => v ?? '');
  };
  let labels: string[] = [];
  const series = kids(group, 'ser').map((ser, i) => {
    const cat = points(kid(ser, 'cat'));
    if (cat.length > labels.length) labels = cat;
    const fill = ctx.colors.fill(kid(ser, 'spPr'));
    const lineFill = ctx.colors.fill(path(ser, 'spPr', 'ln'));
    const color = fill && fill !== 'none' ? fill.hex : lineFill && lineFill !== 'none' ? lineFill.hex : undefined;
    return {
      name: points(kid(ser, 'tx'))[0] || desc(kid(ser, 'tx'), 'v')?.textContent || `Series ${i + 1}`,
      values: points(kid(ser, 'val')).map((v) => num(v)),
      ...(color ? { color } : {}),
    };
  });
  if (!series.length) return null;
  if (!labels.length) labels = series[0].values.map((_, i) => String(i + 1));
  const titleText = Array.from(desc(desc(doc?.documentElement, 'title'), 'rich')?.getElementsByTagName('*') ?? [])
    .filter((e) => e.localName === 't')
    .map((e) => e.textContent)
    .join('');
  return {
    id: uid(), type: 'chart', name, x: x.x, y: x.y, w: x.w, h: x.h, rotation: 0, opacity: 1,
    chartType, labels, series,
    ...(titleText ? { title: titleText } : {}),
    showLegend: !!desc(doc?.documentElement, 'legend'),
  };
}

function convertTable(frame: El, x: Xfrm, ctx: Ctx): SlideElement[] {
  const tbl = desc(frame, 'tbl');
  if (!tbl) return [];
  const cols = kids(kid(tbl, 'tblGrid'), 'gridCol').map((c) => emuToPx(num(attr(c, 'w'))));
  const totalW = cols.reduce((a, b) => a + b, 0) || x.w;
  const tblPr = kid(tbl, 'tblPr');
  let style: TextStyle | undefined;
  // Merged-away cells (hMerge / vMerge) are left out; their origin cell carries the span,
  // which is exactly how an HTML table lays them out.
  const rows: TableCell[][] = kids(tbl, 'tr').map((tr) =>
    kids(tr, 'tc').flatMap((tc): TableCell[] => {
      if (attr(tc, 'hMerge') === '1' || attr(tc, 'vMerge') === '1') return [];
      const fill = ctx.colors.fill(kid(tc, 'tcPr'));
      const text = parseText(kid(tc, 'txBody'), ctx, null, null);
      if (text?.hasText && !style) style = text.style;
      const colSpan = num(attr(tc, 'gridSpan'), 1);
      const rowSpan = num(attr(tc, 'rowSpan'), 1);
      return [{
        html: text?.hasText ? text.html : '<p></p>',
        ...(fill && fill !== 'none' ? { fill: fill.hex } : {}),
        ...(colSpan > 1 ? { colSpan } : {}),
        ...(rowSpan > 1 ? { rowSpan } : {}),
      }];
    }),
  );
  if (!rows.length) return [];
  const accent = ctx.colors.scheme('accent1') ?? '#4472c4';
  const el: TableElement = {
    id: uid(), type: 'table', name: 'Table', x: x.x, y: x.y, w: x.w, h: x.h, rotation: 0, opacity: 1,
    rows,
    colWidths: cols.length ? cols.map((c) => c / totalW) : rows[0].map(() => 1 / rows[0].length),
    headerRow: attr(tblPr, 'firstRow') === '1',
    banded: attr(tblPr, 'bandRow') === '1',
    borderColor: '#cbd5e1',
    headerFill: accent,
    headerColor: '#ffffff',
    bandFill: '#eef2f7',
    fill: '#ffffff',
    ...(style ? { style: { ...style, verticalAlign: 'middle' as const } } : {}),
  };
  return [el];
}

async function convertTree(tree: El | null, ctx: Ctx, tf: Transform = identity, skipPlaceholders = false): Promise<SlideElement[]> {
  if (!tree) return [];
  const out: SlideElement[] = [];
  for (const node of Array.from(tree.children)) {
    let n: El = node;
    if (n.localName === 'AlternateContent') {
      n = kid(n, 'Fallback')?.firstElementChild ?? kid(n, 'Choice')?.firstElementChild ?? n;
    }
    if (skipPlaceholders && phOf(n)) continue;
    switch (n.localName) {
      case 'sp':
        out.push(...(await convertShape(n, ctx, tf)));
        break;
      case 'pic':
        out.push(...(await convertPicture(n, ctx, tf)));
        break;
      case 'cxnSp': {
        const x = readXfrm(path(n, 'spPr', 'xfrm'));
        if (x) {
          const el = lineFrom(tf(x), path(n, 'spPr', 'ln'), ctx, attr(path(n, 'nvCxnSpPr', 'cNvPr'), 'name') ?? 'Connector', kid(n, 'style'));
          ctx.idMap.set(attr(path(n, 'nvCxnSpPr', 'cNvPr'), 'id') ?? '', el.id);
          out.push(el);
        }
        break;
      }
      case 'grpSp': {
        const g = path(n, 'grpSpPr', 'xfrm');
        const off = readXfrm(g);
        const chOff = kid(g, 'chOff');
        const chExt = kid(g, 'chExt');
        if (off && chOff && chExt) {
          const cx = emuToPx(num(attr(chOff, 'x'))), cy = emuToPx(num(attr(chOff, 'y')));
          const cw = emuToPx(num(attr(chExt, 'cx'))) || 1, ch = emuToPx(num(attr(chExt, 'cy'))) || 1;
          const sx = off.w / cw, sy = off.h / ch;
          if (off.rot) ctx.warn('Rotated groups were imported without their rotation.');
          const inner: Transform = (x) => tf({ ...x, x: off.x + (x.x - cx) * sx, y: off.y + (x.y - cy) * sy, w: x.w * sx, h: x.h * sy });
          out.push(...(await convertTree(n, ctx, inner, skipPlaceholders)));
        } else out.push(...(await convertTree(n, ctx, tf, skipPlaceholders)));
        break;
      }
      case 'graphicFrame': {
        const x = readXfrm(kid(n, 'xfrm'));
        if (!x) break;
        const uri = attr(desc(n, 'graphicData'), 'uri') ?? '';
        const nm = attr(path(n, 'nvGraphicFramePr', 'cNvPr'), 'name') ?? 'Object';
        if (uri.endsWith('/table')) out.push(...convertTable(n, tf(x), ctx));
        else if (uri.includes('chart')) {
          const chart = await convertChart(n, tf(x), nm, ctx);
          if (chart) out.push(chart);
          else {
            ctx.warn('Some charts could not be read and were replaced with placeholders.');
            out.push(placeholderBox(nm, tf(x), 'Chart'));
          }
        } else if (uri.includes('diagram')) {
          ctx.warn('SmartArt diagrams were replaced with placeholders.');
          out.push(placeholderBox(nm, tf(x), 'SmartArt: not imported yet'));
        } else {
          ctx.warn('Embedded objects (video, OLE) were replaced with placeholders.');
          out.push(placeholderBox(nm, tf(x), 'Embedded object'));
        }
        break;
      }
    }
  }
  return out;
}

// ------------------------------------------------------------------ Backgrounds, transitions, animations
async function readBackground(cSld: El | null, ctx: Ctx): Promise<Background | undefined> {
  const bg = kid(cSld, 'bg');
  if (!bg) return undefined;
  const bgPr = kid(bg, 'bgPr');
  if (bgPr) {
    const grad = kid(bgPr, 'gradFill');
    if (grad) {
      const stops = kids(kid(grad, 'gsLst'), 'gs')
        .map((gs) => ({ offset: num(attr(gs, 'pos')) / 100000, color: ctx.colors.resolve(gs.firstElementChild)?.hex ?? '#ffffff' }))
        .sort((a, b) => a.offset - b.offset);
      const ang = num(attr(kid(grad, 'lin'), 'ang'), 5400000) / 60000;
      if (stops.length) return { kind: 'gradient', angle: Math.round(ang + 90), stops };
    }
    const blip = path(bgPr, 'blipFill', 'blip');
    if (blip) {
      const src = await loadImage(ctx, attr(blip, 'embed'));
      if (src) return { kind: 'image', src, fit: kid(kid(bgPr, 'blipFill'), 'tile') ? 'tile' : 'cover' };
    }
    const c = ctx.colors.fill(bgPr);
    if (c && c !== 'none') return { kind: 'solid', color: c.hex };
    const patt = kid(bgPr, 'pattFill');
    if (patt) return { kind: 'solid', color: ctx.colors.resolve(kid(patt, 'bgClr')?.firstElementChild ?? null)?.hex ?? '#ffffff' };
  }
  const ref = kid(bg, 'bgRef');
  if (ref) {
    const c = ctx.colors.resolve(ref.firstElementChild);
    if (c) return { kind: 'solid', color: c.hex };
  }
  return undefined;
}

const DIR_IN: Record<string, Direction> = { l: 'right', r: 'left', u: 'down', d: 'up' };
const TRANSITIONS: Record<string, TransitionKind> = {
  fade: 'fade', dissolve: 'dissolve', push: 'push', wipe: 'wipe', split: 'split', circle: 'circle', diamond: 'diamond',
  zoom: 'zoom', cover: 'cover', pull: 'uncover', flip: 'flip', prism: 'cube', morph: 'morph', vortex: 'swirl', switch: 'cube',
  conveyor: 'push', pan: 'push', ferris: 'spin', gallery: 'push', flythrough: 'zoom', reveal: 'fade', ripple: 'circle', honeycomb: 'dissolve', glitter: 'dissolve', shred: 'dissolve', curtains: 'split', wind: 'push', airplane: 'push', fall: 'drop', drape: 'drop', crush: 'zoom', peelOff: 'uncover', pageCurlDouble: 'uncover', pageCurlSingle: 'uncover', newsflash: 'spin', wheel: 'spin', randomBar: 'wipe', blinds: 'wipe', checker: 'dissolve', strips: 'wipe', comb: 'wipe', cut: 'none', random: 'fade', plus: 'diamond', wedge: 'circle',
};

function readTransition(sld: El): { transition: Transition; afterMs?: number } | null {
  let t: El | null = null;
  for (const c of Array.from(sld.children)) {
    if (c.localName === 'transition') t = c;
    if (c.localName === 'AlternateContent') {
      t = desc(kid(c, 'Choice'), 'transition') ?? desc(kid(c, 'Fallback'), 'transition');
    }
    if (t) break;
  }
  if (!t) return null;
  const effect = t.firstElementChild;
  const name = effect?.localName ?? '';
  const kind: TransitionKind = effect ? TRANSITIONS[name] ?? 'fade' : 'none';
  const durAttr = Array.from(t.attributes).find((a) => a.localName === 'dur')?.value;
  const spd = attr(t, 'spd');
  const durationMs = durAttr ? num(durAttr, 700) : spd === 'fast' ? 500 : spd === 'slow' ? 1000 : 750;
  const dir = DIR_IN[attr(effect, 'dir') ?? ''] ?? undefined;
  const adv = attr(t, 'advTm');
  return { transition: { kind, durationMs, ...(dir ? { direction: dir } : {}) }, ...(adv ? { afterMs: num(adv) } : {}) };
}

const ENTRANCE: Record<number, string> = { 1: 'fade', 10: 'fade', 2: 'fly', 3: 'wipe', 12: 'pan', 16: 'wipe', 18: 'wipe', 21: 'spiralIn', 22: 'wipe', 23: 'zoom', 26: 'bounce', 31: 'spiralIn', 37: 'rise', 42: 'rise', 47: 'rise', 49: 'tumble', 53: 'zoom', 55: 'flip', 45: 'flip', 15: 'drift' };
const EMPHASIS: Record<number, string> = { 6: 'grow', 8: 'spin', 26: 'pulse', 32: 'wiggle', 35: 'flash', 9: 'pulse', 19: 'flash' };
const EXIT: Record<number, string> = { 1: 'fadeOut', 10: 'fadeOut', 2: 'flyOut', 22: 'wipeOut', 23: 'zoomOut', 53: 'shrink', 42: 'sink', 47: 'sink', 21: 'spiralOut', 55: 'flipOut' };
const FLY_DIR: Record<number, Direction> = { 1: 'up', 2: 'right', 4: 'down', 8: 'left' };

function readAnimations(sld: El, idMap: Map<string, string>, warn: (m: string) => void): AnimationStep[] {
  const timing = kid(sld, 'timing');
  if (!timing) return [];
  const steps: AnimationStep[] = [];
  let unsupported = 0;
  const all = Array.from(timing.getElementsByTagName('*')).filter((e) => e.localName === 'cTn' && e.getAttribute('presetClass'));
  for (const ctn of all) {
    const cls = ctn.getAttribute('presetClass');
    const id = num(ctn.getAttribute('presetID'));
    const spid = attr(desc(ctn, 'spTgt'), 'spid');
    const elementId = spid ? idMap.get(spid) : undefined;
    if (!elementId) continue;
    const effect =
      cls === 'entr' ? ENTRANCE[id] ?? 'fade' : cls === 'emph' ? EMPHASIS[id] ?? 'pulse' : cls === 'exit' ? EXIT[id] ?? 'fadeOut' : cls === 'path' ? 'line' : null;
    if (!effect) {
      unsupported++;
      continue;
    }
    const nodeType = ctn.getAttribute('nodeType');
    const trigger: AnimationTrigger = nodeType === 'withEffect' ? 'withPrev' : nodeType === 'afterEffect' ? 'afterPrev' : 'onClick';
    const delayAttr = attr(path(ctn, 'stCondLst', 'cond'), 'delay');
    const innerDur = Array.from(ctn.getElementsByTagName('*')).find((e) => e.localName === 'cTn' && e.getAttribute('dur') && e.getAttribute('dur') !== 'indefinite');
    const dur = num(innerDur?.getAttribute('dur'), 600);
    const subtype = num(ctn.getAttribute('presetSubtype'));
    const type = cls === 'entr' ? 'entrance' : cls === 'emph' ? 'emphasis' : cls === 'exit' ? 'exit' : 'motionPath';
    steps.push({
      id: uid(),
      elementId,
      type,
      effect,
      trigger,
      delayMs: num(delayAttr, 0) || 0,
      durationMs: Math.max(200, dur),
      ...((effect === 'fly' || effect === 'flyOut' || effect === 'wipe' || effect === 'wipeOut' || effect === 'pan') && FLY_DIR[subtype] ? { direction: FLY_DIR[subtype] } : {}),
      ...(type === 'motionPath' ? { direction: 'right' as Direction, distance: 400 } : {}),
    });
  }
  // The very first step in PowerPoint is a click unless it is "with/after previous".
  if (unsupported) warn('Some animations could not be converted.');
  return steps;
}

async function readNotes(ctx: Ctx): Promise<string> {
  const rel = [...ctx.rels.values()].find((r) => r.type === 'notesSlide');
  if (!rel) return '';
  const doc = await ctx.pkg.xml(rel.target);
  if (!doc) return '';
  const tree = desc(doc.documentElement, 'spTree');
  for (const sp of kids(tree, 'sp')) {
    const ph = phOf(sp);
    if (ph?.type !== 'body') continue;
    return kids(kid(sp, 'txBody'), 'p')
      .map((p) => Array.from(p.getElementsByTagName('*')).filter((e) => e.localName === 't').map((t) => t.textContent ?? '').join(''))
      .join('\n')
      .trim();
  }
  return '';
}

// ------------------------------------------------------------------ Theme
async function readTheme(pkg: Package, masterPath: string): Promise<ThemeInfo> {
  const rels = await pkg.rels(masterPath);
  const themeRel = [...rels.values()].find((r) => r.type === 'theme');
  const doc = themeRel ? await pkg.xml(themeRel.target) : await pkg.xml('ppt/theme/theme1.xml');
  const colors: Record<string, string> = { dk1: '#000000', lt1: '#ffffff', dk2: '#44546a', lt2: '#e7e6e6', accent1: '#4472c4', accent2: '#ed7d31', accent3: '#a5a5a5', accent4: '#ffc000', accent5: '#5b9bd5', accent6: '#70ad47', hlink: '#0563c1', folHlink: '#954f72' };
  let major = 'Calibri Light', minor = 'Calibri';
  if (doc) {
    const scheme = desc(doc.documentElement, 'clrScheme');
    for (const c of Array.from(scheme?.children ?? [])) {
      const v = c.firstElementChild;
      if (!v) continue;
      const hex = v.localName === 'srgbClr' ? attr(v, 'val') : attr(v, 'lastClr') ?? (attr(v, 'val') === 'window' ? 'FFFFFF' : '000000');
      if (hex) colors[c.localName] = '#' + hex;
    }
    major = attr(path(desc(doc.documentElement, 'majorFont'), 'latin'), 'typeface') || major;
    minor = attr(path(desc(doc.documentElement, 'minorFont'), 'latin'), 'typeface') || minor;
  }
  return { colors, major, minor };
}

function readClrMap(masterDoc: Document | null, layoutDoc: Document | null, slideDoc: Document): ClrMap {
  const base: ClrMap = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
  const m = desc(masterDoc?.documentElement, 'clrMap');
  if (m) for (const a of Array.from(m.attributes)) base[a.localName] = a.value;
  for (const doc of [layoutDoc, slideDoc]) {
    const ov = desc(desc(doc?.documentElement, 'clrMapOvr'), 'overrideClrMapping');
    if (ov) for (const a of Array.from(ov.attributes)) base[a.localName] = a.value;
  }
  return base;
}

// ------------------------------------------------------------------ Entry point
export async function importPptx(file: Blob, opts: ImportOptions = {}): Promise<ImportResult> {
  const warnings = new Set<string>();
  const warn = (m: string) => warnings.add(m);
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw new Error('This file is not a valid PowerPoint (.pptx) file. Old .ppt files must be saved as .pptx first.');
  }
  const pkg = new Package(zip);
  const presPath = 'ppt/presentation.xml';
  const pres = await pkg.xml(presPath);
  if (!pres) throw new Error('This file is not a PowerPoint presentation.');
  const presRels = await pkg.rels(presPath);
  const sldSz = desc(pres.documentElement, 'sldSz');
  const size = {
    w: Math.round(emuToPx(num(attr(sldSz, 'cx'), 12192000))),
    h: Math.round(emuToPx(num(attr(sldSz, 'cy'), 6858000))),
  };
  const saveImage = opts.saveImage ?? (async (blob: Blob, name: string) => {
    const { saveImageAsset, ASSET_PREFIX } = await import('../../storage/assets');
    const rec = await saveImageAsset(blob, name);
    return `${ASSET_PREFIX}${rec.id}`;
  });

  // <p:sldId id="256" r:id="rId2"/>: we need the namespaced r:id, not the numeric id.
  const slideIds = kids(desc(pres.documentElement, 'sldIdLst'), 'sldId')
    .map((s) => Array.from(s.attributes).find((a) => a.localName === 'id' && a.name !== 'id')?.value)
    .filter((v): v is string => !!v);
  const slidePaths = slideIds.map((rid) => presRels.get(rid)?.target).filter((p): p is string => !!p);
  if (slidePaths.length === 0) throw new Error('No slides were found in this presentation.');

  let themeInfo: ThemeInfo | null = null;
  const imageCache = new Map<string, string>();
  const slides: Slide[] = [];

  for (const slidePath of slidePaths) {
    const slideDoc = await pkg.xml(slidePath);
    if (!slideDoc) continue;
    const slideRels = await pkg.rels(slidePath);
    const layoutPath = [...slideRels.values()].find((r) => r.type === 'slideLayout')?.target;
    const layoutDoc = layoutPath ? await pkg.xml(layoutPath) : null;
    const layoutRels = layoutPath ? await pkg.rels(layoutPath) : new Map<string, Rel>();
    const masterPath = [...layoutRels.values()].find((r) => r.type === 'slideMaster')?.target;
    const masterDoc = masterPath ? await pkg.xml(masterPath) : null;
    const masterRels = masterPath ? await pkg.rels(masterPath) : new Map<string, Rel>();
    const theme = await readTheme(pkg, masterPath ?? 'ppt/slideMasters/slideMaster1.xml');
    themeInfo ??= theme;
    const colors = new Colors(theme, readClrMap(masterDoc, layoutDoc, slideDoc));

    const masterTree = desc(masterDoc?.documentElement, 'spTree');
    const layoutTree = desc(layoutDoc?.documentElement, 'spTree');
    const slideRoot = slideDoc.documentElement;
    const base = {
      pkg, colors, theme, saveImage, warn, imageCache,
      layoutPh: collectPlaceholders(layoutTree),
      masterPh: collectPlaceholders(masterTree),
      masterTx: desc(masterDoc?.documentElement, 'txStyles'),
    };
    const slideCtx: Ctx = { ...base, partPath: slidePath, rels: slideRels, idMap: new Map() };
    const layoutCtx: Ctx = { ...base, partPath: layoutPath ?? '', rels: layoutRels, idMap: new Map() };
    const masterCtx: Ctx = { ...base, partPath: masterPath ?? '', rels: masterRels, idMap: new Map() };

    // Static shapes from the master and layout (logos, bars…) sit behind the slide's own.
    const showMaster = attr(slideRoot, 'showMasterSp') !== '0' && attr(layoutDoc?.documentElement, 'showMasterSp') !== '0';
    const decor: SlideElement[] = [];
    if (showMaster) decor.push(...(await convertTree(masterTree, masterCtx, identity, true)));
    decor.push(...(await convertTree(layoutTree, layoutCtx, identity, true)));
    decor.forEach((d) => (d.name = `Layout · ${d.name}`));
    const own = await convertTree(desc(slideRoot, 'spTree'), slideCtx);

    const cSld = kid(slideRoot, 'cSld');
    const background =
      (await readBackground(cSld, slideCtx)) ??
      (await readBackground(kid(layoutDoc?.documentElement, 'cSld'), layoutCtx)) ??
      (await readBackground(kid(masterDoc?.documentElement, 'cSld'), masterCtx)) ?? { kind: 'solid', color: theme.colors.lt1 ?? '#ffffff' };
    const tr = readTransition(slideRoot);
    const timeline = readAnimations(slideRoot, slideCtx.idMap, warn);

    slides.push({
      id: uid(),
      layoutId: 'layout-blank',
      background,
      elements: [...decor, ...own],
      timeline,
      notes: await readNotes(slideCtx),
      transition: tr?.transition ?? { kind: 'none', durationMs: 500 },
      advance: tr?.afterMs != null ? { onClick: true, afterMs: tr.afterMs } : { onClick: true },
      ...(attr(slideRoot, 'show') === '0' ? { hidden: true } : {}),
    });
  }

  const t = themeInfo ?? { colors: { dk1: '#000000', lt1: '#ffffff', accent1: '#4472c4', accent2: '#ed7d31', accent3: '#a5a5a5', accent4: '#ffc000', dk2: '#44546a' }, major: 'Calibri Light', minor: 'Calibri' };
  const deckTheme: Theme = {
    id: 'imported',
    name: 'Imported theme',
    colors: {
      background: t.colors.lt1 ?? '#ffffff',
      text: t.colors.dk1 ?? '#000000',
      heading: t.colors.dk2 ?? t.colors.dk1 ?? '#000000',
      accent1: t.colors.accent1 ?? '#4472c4',
      accent2: t.colors.accent2 ?? '#ed7d31',
      accent3: t.colors.accent3 ?? '#a5a5a5',
      accent4: t.colors.accent4 ?? '#ffc000',
    },
    fonts: { heading: t.major, body: t.minor },
  };
  const deck = createPresentation({ title: opts.title ?? 'Imported presentation', size, theme: deckTheme });
  deck.slides = slides;
  const fonts = new Set([t.major, t.minor]);
  const known = ['Inter', 'Montserrat', 'Poppins', 'Playfair Display', 'Roboto Slab', 'Lora', 'Caveat', 'Patrick Hand', 'Fredoka', 'Arial', 'Georgia', 'Times New Roman', 'Courier New'];
  const missing = [...fonts].filter((f) => !known.includes(f));
  if (missing.length) warn(`Fonts not available in the browser (${missing.join(', ')}) are shown with a similar font.`);
  return { deck, warnings: [...warnings] };
}
