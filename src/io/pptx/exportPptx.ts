import type PptxGenJS from 'pptxgenjs';
import JSZip from 'jszip';
import type {
  Background,
  Direction,
  ImageElement,
  LineElement,
  Presentation,
  ShapeElement,
  ShapeKind,
  TableElement,
  ChartElement,
  IconElement,
  DrawingElement,
  SlideElement,
  TextElement,
  TextStyle,
  Transition, WidgetElement } from '../../model/types';
import { filterCss, resolveBackground } from '../../render/styles';
import { CHART_COLORS, drawingSvg, iconDataUrl } from '../../render/objects';
import { pxToInch, pxToPt, toHex6 } from './units';
import { frameSvg } from '../../model/frame';

type PptxSlide = PptxGenJS.Slide;
type TextRun = PptxGenJS.TextProps;

export interface ExportResult {
  blob: Blob;
  warnings: string[];
}

export interface ExportOptions {
  /** Loads a picture (asset: URL, data URL, http URL) as a Blob. */
  loadImage?: (src: string) => Promise<Blob | null>;
}

const SHAPE_MAP: Record<ShapeKind, string> = {
  rect: 'rect',
  roundRect: 'roundRect',
  ellipse: 'ellipse',
  triangle: 'triangle',
  rightTriangle: 'rtTriangle',
  diamond: 'diamond',
  pentagon: 'pentagon',
  hexagon: 'hexagon',
  star5: 'star5',
  arrowRight: 'rightArrow',
  arrowLeft: 'leftArrow',
  chevron: 'chevron',
  parallelogram: 'parallelogram',
  heart: 'heart',
  callout: 'wedgeRoundRectCallout',
  cloud: 'cloud',
};

// ------------------------------------------------------------------ Text
/** '#rrggbb' or 'rgb(r, g, b)' → 'RRGGBB' for PowerPoint. */
function cssHex(c: string): string | undefined {
  const hex = /^#([0-9a-f]{6})$/i.exec(c.trim());
  if (hex) return hex[1].toUpperCase();
  const rgb = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c);
  return rgb ? rgb.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase() : undefined;
}

interface Marks {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  href?: string;
  sup?: boolean;
  sub?: boolean;
  highlight?: string;
}

/** Convert TipTap HTML into pptxgenjs text runs (paragraphs, bullets, numbering, marks, links). */
export function htmlToRuns(html: string, paragraphOpts: Partial<PptxGenJS.TextPropsOptions> = {}): TextRun[] {
  const doc = new DOMParser().parseFromString(`<div>${html || '<p></p>'}</div>`, 'text/html');
  const paragraphs: { runs: TextRun[]; bullet?: PptxGenJS.TextPropsOptions['bullet']; level: number }[] = [];

  const inline = (node: Node, marks: Marks, out: TextRun[]) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? '';
      if (text) {
        out.push({
          text,
          options: {
            ...(marks.bold ? { bold: true } : {}),
            ...(marks.italic ? { italic: true } : {}),
            ...(marks.underline ? { underline: { style: 'sng' } } : {}),
            ...(marks.strike ? { strike: 'sngStrike' } : {}),
            ...(marks.href ? { hyperlink: { url: marks.href } } : {}),
            ...(marks.sup ? { superscript: true } : {}),
            ...(marks.sub ? { subscript: true } : {}),
            ...(marks.highlight ? { highlight: marks.highlight } : {}),
          },
        });
      }
      return;
    }
    if (!(node instanceof Element)) return;
    const tag = node.tagName.toLowerCase();
    if (tag === 'br') {
      out.push({ text: '', options: { softBreakBefore: true } });
      return;
    }
    const next: Marks = { ...marks };
    if (tag === 'strong' || tag === 'b') next.bold = true;
    if (tag === 'em' || tag === 'i') next.italic = true;
    if (tag === 'u') next.underline = true;
    if (tag === 's' || tag === 'strike' || tag === 'del') next.strike = true;
    if (tag === 'a') next.href = node.getAttribute('href') ?? undefined;
    if (tag === 'sup') next.sup = true;
    if (tag === 'sub') next.sub = true;
    if (tag === 'mark') next.highlight = cssHex((node as HTMLElement).style.backgroundColor) ?? 'FFFF00';
    node.childNodes.forEach((c) => inline(c, next, out));
  };

  const block = (node: Element, level: number, bullet?: PptxGenJS.TextPropsOptions['bullet']) => {
    const tag = node.tagName.toLowerCase();
    if (tag === 'ul' || tag === 'ol') {
      for (const li of Array.from(node.children)) block(li, level + 1, tag === 'ol' ? { type: 'number' } : true);
      return;
    }
    if (tag === 'li') {
      // An <li> holds <p> and maybe nested lists.
      for (const child of Array.from(node.children)) {
        const t = child.tagName.toLowerCase();
        if (t === 'ul' || t === 'ol') block(child, level, undefined);
        else block(child, level, bullet);
      }
      if (node.children.length === 0) {
        const runs: TextRun[] = [];
        inline(node, {}, runs);
        paragraphs.push({ runs, bullet, level });
      }
      return;
    }
    const runs: TextRun[] = [];
    // A translation line on a bilingual slide is written in italics.
    node.childNodes.forEach((c) => inline(c, node.hasAttribute('data-tr') ? { italic: true } : {}, runs));
    paragraphs.push({ runs, bullet, level });
  };

  const root = doc.body.firstElementChild!;
  for (const child of Array.from(root.childNodes)) {
    if (child instanceof Element) block(child, 0);
    else if (child.textContent?.trim()) paragraphs.push({ runs: [{ text: child.textContent }], level: 0 });
  }

  const out: TextRun[] = [];
  paragraphs.forEach((p, i) => {
    const runs = p.runs.length ? p.runs : [{ text: '' }];
    runs.forEach((r, j) => {
      out.push({
        text: r.text,
        options: {
          ...paragraphOpts,
          ...r.options,
          ...(p.bullet ? { bullet: p.bullet, indentLevel: Math.max(0, p.level - 1) } : {}),
          ...(j === runs.length - 1 && i < paragraphs.length - 1 ? { breakLine: true } : {}),
        },
      });
    });
  });
  return out;
}

function textOptions(style: TextStyle, opacity: number): PptxGenJS.TextPropsOptions {
  return {
    fontFace: style.fontFamily,
    fontSize: Math.max(1, Math.round(pxToPt(style.fontSize) * 10) / 10),
    color: toHex6(style.color) ?? '000000',
    bold: !!style.bold,
    italic: !!style.italic,
    ...(style.underline ? { underline: { style: 'sng' } } : {}),
    ...(style.strike ? { strike: 'sngStrike' } : {}),
    align: style.align,
    valign: style.verticalAlign === 'middle' ? 'middle' : style.verticalAlign,
    lineSpacingMultiple: Math.max(0.5, Math.min(3, style.lineHeight / 1.2)),
    ...(style.letterSpacing ? { charSpacing: pxToPt(style.letterSpacing) } : {}),
    ...(opacity < 1 ? { transparency: Math.round((1 - opacity) * 100) } : {}),
    paraSpaceBefore: 0,
    paraSpaceAfter: 0,
  };
}

function geometry(el: SlideElement) {
  return {
    x: pxToInch(el.x),
    y: pxToInch(el.y),
    w: pxToInch(Math.max(1, el.w)),
    h: pxToInch(Math.max(1, el.h)),
    ...(el.rotation ? { rotate: el.rotation } : {}),
  };
}

function shadowOf(el: SlideElement): PptxGenJS.ShadowProps | undefined {
  const s = el.effects?.shadow;
  if (!s) return undefined;
  const hex = toHex6(s.color) ?? '000000';
  return {
    type: 'outer',
    blur: pxToPt(s.blur),
    offset: pxToPt(Math.hypot(s.x, s.y)),
    angle: Math.round(((Math.atan2(s.y, s.x) * 180) / Math.PI + 360) % 360),
    color: hex,
    opacity: 0.5,
  };
}

// ------------------------------------------------------------------ Images & backgrounds
function canvas(w: number, h: number): CanvasRenderingContext2D | null {
  try {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c.getContext('2d');
  } catch {
    return null;
  }
}

const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

function loadBitmap(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image load failed'));
    img.src = url;
  });
}

/** Render an SVG string to a PNG data URL (2× for sharpness). */
async function svgToPng(svg: string, w: number, h: number): Promise<string | null> {
  const scale = 2;
  const ctx = canvas(w * scale, h * scale);
  if (!ctx) return null;
  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  if (!img) return null;
  ctx.drawImage(img, 0, 0, w * scale, h * scale);
  return ctx.canvas.toDataURL('image/png');
}

/** pptxgenjs wants "image/png;base64,…" without the "data:" prefix. */
const forPptx = (dataUrl: string) => dataUrl.replace(/^data:/, '');

/** Crop a picture to what the slide shows (object-fit: cover, or an explicit crop). */
async function pictureData(el: ImageElement, blob: Blob): Promise<string> {
  const original = await blobToDataUrl(blob);
  try {
    const img = await loadBitmap(blob);
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    let sx = 0, sy = 0, sw = nw, sh = nh;
    if (el.crop) {
      sx = el.crop.x * nw;
      sy = el.crop.y * nh;
      sw = el.crop.w * nw;
      sh = el.crop.h * nh;
    } else {
      const target = el.w / el.h;
      if (nw / nh > target) {
        sw = nh * target;
        sx = (nw - sw) / 2;
      } else {
        sh = nw / target;
        sy = (nh - sh) / 2;
      }
    }
    const scale = Math.min(1, 2400 / Math.max(sw, sh));
    const ctx = canvas(sw * scale, sh * scale);
    if (!ctx) return original;
    // Bake filters (brightness, B&W, warmth…) into the exported picture.
    const f = filterCss(el.filters);
    if (f) ctx.filter = f;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw * scale, sh * scale);
    if (el.frame) {
      // Frames: cut the picture to the frame's shape (PowerPoint gets a transparent PNG).
      ctx.filter = 'none';
      const size = { w: ctx.canvas.width, h: ctx.canvas.height };
      const mask = await loadBitmap(new Blob([frameSvg(el.frame, size)], { type: 'image/svg+xml' }));
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mask, 0, 0, size.w, size.h);
      ctx.globalCompositeOperation = 'source-over';
      return ctx.canvas.toDataURL('image/png');
    }
    const png = blob.type === 'image/png' || blob.type === 'image/gif' || blob.type === 'image/svg+xml';
    return ctx.canvas.toDataURL(png ? 'image/png' : 'image/jpeg', 0.9);
  } catch {
    return original;
  }
}

function paintPattern(ctx: CanvasRenderingContext2D, bg: Extract<Background, { kind: 'pattern' }>, w: number, h: number) {
  ctx.fillStyle = bg.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = bg.fg;
  ctx.strokeStyle = bg.fg;
  if (bg.pattern === 'dots') for (let y = 20; y < h; y += 40) for (let x = 20; x < w; x += 40) ctx.fillRect(x - 3, y - 3, 6, 6);
  if (bg.pattern === 'grid') {
    for (let x = 0; x < w; x += 60) ctx.fillRect(x, 0, 2, h);
    for (let y = 0; y < h; y += 60) ctx.fillRect(0, y, w, 2);
  }
  if (bg.pattern === 'lines') for (let y = 61; y < h; y += 64) ctx.fillRect(0, y, w, 3);
  if (bg.pattern === 'checks') for (let y = 0; y < h; y += 40) for (let x = (y / 40) % 2 ? 40 : 0; x < w; x += 80) ctx.fillRect(x, y, 40, 40);
  if (bg.pattern === 'stripes') {
    ctx.lineWidth = 12;
    for (let x = -h; x < w; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + h, 0);
      ctx.stroke();
    }
  }
}

async function applyBackground(s: PptxSlide, bg: Background | undefined, w: number, h: number, opts: ExportOptions) {
  if (!bg) return;
  if (bg.kind === 'solid') {
    const hex = toHex6(bg.color);
    if (hex) s.background = { color: hex };
    return;
  }
  if (bg.kind === 'gradient') {
    // Written as a native PowerPoint gradient after export (see gradientXml); this colour is
    // just the placeholder pptxgenjs needs.
    const hex = toHex6(bg.stops[0]?.color);
    if (hex) s.background = { color: hex };
    return;
  }
  const fallback = bg.kind === 'pattern' ? bg.bg : '#ffffff';
  const ctx = canvas(w, h);
  if (!ctx) {
    const hex = toHex6(fallback);
    if (hex) s.background = { color: hex };
    return;
  }
  if (bg.kind === 'pattern') {
    paintPattern(ctx, bg, w, h);
  } else if (bg.kind === 'image') {
    const blob = await opts.loadImage?.(bg.src);
    if (!blob) return;
    const img = await loadBitmap(blob).catch(() => null);
    if (!img) return;
    const r = bg.fit === 'contain' ? Math.min(w / img.width, h / img.height) : Math.max(w / img.width, h / img.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, (w - img.width * r) / 2, (h - img.height * r) / 2, img.width * r, img.height * r);
  }
  s.background = { data: forPptx(ctx.canvas.toDataURL(bg.kind === 'image' ? 'image/jpeg' : 'image/png', 0.9)) };
}

// ------------------------------------------------------------------ Elements
/** Plain text of a table cell (paragraphs become line breaks). */
function cellText(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html.replace(/<\/p>\s*<p>/g, '</p>\n<p>')}</div>`, 'text/html');
  return (doc.body.textContent ?? '').trim();
}

/** Fill {{page}} / {{total}} tokens for the slide being exported. */
let pageTokens = (html: string) => html;

async function addElement(pptx: PptxGenJS, s: PptxSlide, el: SlideElement, opts: ExportOptions, warn: (m: string) => void) {
  if (el.hidden) return;
  const shadow = shadowOf(el);
  switch (el.type) {
    case 'text': {
      const t = el as TextElement;
      s.addText(htmlToRuns(pageTokens(t.html)), { ...geometry(t), ...textOptions(t.style, t.opacity), margin: 0, fit: 'none', wrap: true, objectName: t.name, ...(shadow ? { shadow } : {}) });
      return;
    }
    case 'shape': {
      const sh = el as ShapeElement;
      const fillHex = toHex6(sh.fill);
      // Element opacity and fill-only transparency combine into PowerPoint's fill transparency.
      const fillAlpha = sh.opacity * (sh.fillOpacity ?? 1);
      const fill: PptxGenJS.ShapeFillProps = fillHex
        ? { color: fillHex, ...(fillAlpha < 1 ? { transparency: Math.round((1 - fillAlpha) * 100) } : {}) }
        : { type: 'none' };
      const lineHex = sh.strokeWidth > 0 ? toHex6(sh.stroke) : undefined;
      const line: PptxGenJS.ShapeLineProps = lineHex ? { color: lineHex, width: pxToPt(sh.strokeWidth) } : { type: 'none' };
      const shapeName = SHAPE_MAP[sh.shape] as PptxGenJS.SHAPE_NAME;
      const common = { ...geometry(sh), fill, line, objectName: sh.name, ...(shadow ? { shadow } : {}), ...(sh.shape === 'roundRect' ? { rectRadius: 0.12 } : {}) };
      if (sh.html && sh.style) {
        s.addText(htmlToRuns(pageTokens(sh.html)), { ...common, ...textOptions(sh.style, sh.opacity), shape: shapeName, margin: pxToPt(sh.w * 0.08), fit: 'none' });
      } else {
        s.addShape(shapeName, common);
      }
      return;
    }
    case 'line': {
      const l = el as LineElement;
      const hex = toHex6(l.stroke) ?? '000000';
      s.addShape('line' as PptxGenJS.SHAPE_NAME, {
        x: pxToInch(l.x),
        y: pxToInch(l.y + l.h / 2),
        w: pxToInch(l.w),
        h: 0,
        ...(l.rotation ? { rotate: l.rotation } : {}),
        line: {
          color: hex,
          width: pxToPt(l.strokeWidth),
          dashType: l.dash === 'dash' ? 'dash' : l.dash === 'dot' ? 'sysDot' : 'solid',
          ...(l.startArrow ? { beginArrowType: 'triangle' } : {}),
          ...(l.endArrow ? { endArrowType: 'triangle' } : {}),
          ...(l.opacity < 1 ? { transparency: Math.round((1 - l.opacity) * 100) } : {}),
        },
        objectName: l.name,
      });
      return;
    }
    case 'image': {
      const im = el as ImageElement;
      if (!im.src) return; // an empty frame has no picture yet
      const blob = await opts.loadImage?.(im.src).catch(() => null);
      if (!blob) {
        warn('Some pictures could not be read and were left out.');
        return;
      }
      const data = await pictureData(im, blob);
      s.addImage({
        data: forPptx(data),
        ...geometry(im),
        ...(im.flipX ? { flipH: true } : {}),
        ...(im.flipY ? { flipV: true } : {}),
        ...(im.opacity < 1 ? { transparency: Math.round((1 - im.opacity) * 100) } : {}),
        altText: im.name,
      });
      return;
    }
    case 'group':
      for (const c of el.children) await addElement(pptx, s, c, opts, warn);
      return;
    case 'table': {
      const t = el as TableElement;
      const st = t.style;
      const rows: PptxGenJS.TableRow[] = t.rows.map((row, r) =>
        row.map((cell) => {
          const header = t.headerRow && r === 0;
          const band = t.banded && !header && (r - (t.headerRow ? 1 : 0)) % 2 === 1;
          const fill = toHex6(cell.fill ?? (header ? t.headerFill ?? '#7c3aed' : band ? t.bandFill ?? '#f4f4f5' : t.fill ?? '#ffffff'));
          return {
            text: cellText(pageTokens(cell.html)),
            options: {
              ...(fill ? { fill: { color: fill } } : {}),
              bold: header,
              color: toHex6(header ? t.headerColor ?? '#ffffff' : st?.color) ?? '000000',
              ...(cell.colSpan ? { colspan: cell.colSpan } : {}),
              ...(cell.rowSpan ? { rowspan: cell.rowSpan } : {}),
            },
          };
        }),
      );
      s.addTable(rows, {
        ...geometry(t),
        colW: t.colWidths.map((w) => pxToInch(w * t.w)),
        rowH: t.rows.map(() => pxToInch(t.h / t.rows.length)),
        border: { type: 'solid', pt: 1, color: toHex6(t.borderColor) ?? 'D4D4D8' },
        fontFace: st?.fontFamily,
        fontSize: st ? Math.max(6, Math.round(pxToPt(st.fontSize))) : 14,
        align: st?.align === 'justify' ? 'left' : st?.align,
        valign: 'middle',
        margin: 0.05,
      });
      return;
    }
    case 'chart': {
      const ch = el as ChartElement;
      const isPie = ch.chartType === 'pie' || ch.chartType === 'doughnut';
      const type = ({ column: 'bar', bar: 'bar', line: 'line', area: 'area', pie: 'pie', doughnut: 'doughnut' } as const)[ch.chartType];
      const data = (isPie ? ch.series.slice(0, 1) : ch.series).map((sr) => ({ name: sr.name, labels: ch.labels, values: ch.labels.map((_, i) => sr.values[i] || 0) }));
      const colors = isPie ? ch.labels.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]) : ch.series.map((sr, i) => sr.color ?? CHART_COLORS[i % CHART_COLORS.length]);
      s.addChart(type as PptxGenJS.CHART_NAME, data, {
        ...geometry(ch),
        barDir: ch.chartType === 'bar' ? 'bar' : 'col',
        chartColors: colors.map((c) => toHex6(c) ?? '7C3AED'),
        showLegend: ch.showLegend ?? (isPie || ch.series.length > 1),
        legendPos: 't',
        showValue: !!ch.showValues && !isPie,
        showPercent: isPie && ch.showValues !== false,
        ...(ch.title ? { showTitle: true, title: ch.title } : {}),
        ...(ch.fontFamily ? { catAxisLabelFontFace: ch.fontFamily, valAxisLabelFontFace: ch.fontFamily, legendFontFace: ch.fontFamily } : {}),
        catAxisLabelColor: toHex6(ch.textColor) ?? '374151',
        valAxisLabelColor: toHex6(ch.textColor) ?? '374151',
        ...(ch.chartType === 'doughnut' ? { holeSize: 55 } : {}),
      });
      return;
    }
    case 'widget': {
      // Interactive activities can't run in PowerPoint: keep their content as a labelled box.
      const w = el as WidgetElement;
      const title = { spinner: 'Spinner wheel', scoreboard: 'Scoreboard', timer: 'Timer', match: 'Matching game' }[w.widget];
      const body = w.widget === 'match' ? (w.pairs ?? []).map((p) => `${p.left} → ${p.right}`) : w.widget === 'timer' ? [`${Math.round((w.seconds ?? 60) / 60)} minutes`] : w.items;
      s.addText([{ text: title, options: { bold: true, breakLine: true } }, ...body.map((t) => ({ text: t, options: { breakLine: true } }))], {
        ...geometry(w), fill: { color: toHex6(w.colors[0]) ?? '7C3AED' }, color: 'FFFFFF', fontFace: w.fontFamily, fontSize: 16, align: 'center', valign: 'middle', objectName: w.name,
      });
      warn('Classroom activities (spinner, scoreboard, timer, matching) are interactive only in SlideCraft and shared web pages; PowerPoint gets their text.');
      return;
    }
    case 'icon':
    case 'drawing': {
      // Vector art becomes a crisp picture.
      const svg = el.type === 'icon' ? decodeURIComponent(iconDataUrl(el as IconElement).split(',')[1]) : drawingSvg(el as DrawingElement);
      const png = await svgToPng(svg, el.w, el.h);
      if (png) s.addImage({ data: forPptx(png), ...geometry(el), altText: el.name });
      else warn('Some icons or drawings could not be exported.');
      return;
    }
    default:
      warn(`${el.type} elements are not exported yet.`);
  }
}

// ------------------------------------------------------------------ Transitions (XML post-processing)
/** OOXML direction is where the motion goes; ours is where the new slide comes from. */
const OOXML_DIR: Record<Direction, string> = { right: 'l', left: 'r', down: 'u', up: 'd' };

/** Native OOXML gradient background (CSS 90deg = left→right = OOXML 0°). */
export function gradientXml(bg: Extract<Background, { kind: 'gradient' }>): string {
  const stops = bg.stops
    .map((st) => `<a:gs pos="${Math.round(Math.min(1, Math.max(0, st.offset)) * 100000)}"><a:srgbClr val="${toHex6(st.color) ?? 'FFFFFF'}"/></a:gs>`)
    .join('');
  const ang = Math.round((((bg.angle - 90) % 360) + 360) % 360) * 60000;
  return `<p:bg><p:bgPr><a:gradFill rotWithShape="1"><a:gsLst>${stops}</a:gsLst><a:lin ang="${ang}" scaled="0"/></a:gradFill><a:effectLst/></p:bgPr></p:bg>`;
}

export function transitionXml(t: Transition, afterMs?: number): { xml: string; approximated: boolean } | null {
  if (t.kind === 'none' && afterMs == null) return null;
  const spd = t.durationMs < 600 ? 'fast' : t.durationMs < 1000 ? 'med' : 'slow';
  const dir = OOXML_DIR[t.direction ?? 'right'];
  let inner: string;
  let approximated = false;
  switch (t.kind) {
    case 'none': inner = ''; break;
    case 'fade': inner = '<p:fade/>'; break;
    case 'dissolve': inner = '<p:dissolve/>'; break;
    case 'push': inner = `<p:push dir="${dir}"/>`; break;
    case 'wipe': inner = `<p:wipe dir="${dir}"/>`; break;
    case 'cover': inner = `<p:cover dir="${dir}"/>`; break;
    case 'uncover': inner = `<p:pull dir="${dir}"/>`; break;
    case 'split': inner = '<p:split orient="vert" dir="out"/>'; break;
    case 'circle': inner = '<p:circle/>'; break;
    case 'diamond': inner = '<p:diamond/>'; break;
    case 'zoom': inner = '<p:zoom/>'; break;
    default:
      // Flip, cube, spin, swirl, drop and morph need PowerPoint 2010+ extensions; use a fade.
      inner = '<p:fade/>';
      approximated = true;
  }
  const adv = afterMs != null ? ` advTm="${Math.round(afterMs)}"` : '';
  return { xml: `<p:transition spd="${spd}"${adv}>${inner}</p:transition>`, approximated };
}

async function postProcess(buffer: ArrayBuffer, deck: Presentation, warn: (m: string) => void): Promise<Blob> {
  const zip = await JSZip.loadAsync(buffer);
  const slides = deck.slides;
  let approximated = 0;
  for (let i = 0; i < slides.length; i++) {
    const path = `ppt/slides/slide${i + 1}.xml`;
    const file = zip.file(path);
    if (!file) continue;
    let xml = await file.async('string');
    const bg = resolveBackground(deck, slides[i]);
    if (bg?.kind === 'gradient') {
      const native = gradientXml(bg);
      const existing = /<p:bg>[\s\S]*?<\/p:bg>/;
      xml = existing.test(xml) ? xml.replace(existing, native) : xml.replace('<p:cSld>', `<p:cSld>${native}`);
    }
    const t = transitionXml(slides[i].transition, slides[i].advance.afterMs);
    if (!t) {
      zip.file(path, xml);
      continue;
    }
    if (t.approximated) approximated++;
    // p:transition belongs right after p:clrMapOvr (and before any p:timing).
    if (xml.includes('</p:clrMapOvr>')) xml = xml.replace('</p:clrMapOvr>', `</p:clrMapOvr>${t.xml}`);
    else if (xml.includes('<p:timing')) xml = xml.replace('<p:timing', `${t.xml}<p:timing`);
    else xml = xml.replace('</p:sld>', `${t.xml}</p:sld>`);
    zip.file(path, xml);
  }
  if (approximated) warn(`${approximated} transition(s) (Flip, Cube, Spin, Swirl, Drop or Morph) were saved as Fade.`);
  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    compression: 'DEFLATE',
  });
}

// ------------------------------------------------------------------ Entry point
export async function exportPptx(deck: Presentation, opts: ExportOptions = {}): Promise<ExportResult> {
  const warnings = new Set<string>();
  const warn = (m: string) => warnings.add(m);
  const { default: PptxGen } = await import('pptxgenjs');
  const pptx = new PptxGen();
  pptx.defineLayout({ name: 'SLIDECRAFT', width: pxToInch(deck.size.w), height: pxToInch(deck.size.h) });
  pptx.layout = 'SLIDECRAFT';
  pptx.title = deck.title;
  pptx.theme = { headFontFace: deck.theme.fonts.heading, bodyFontFace: deck.theme.fonts.body };

  for (const [slideIndex, slide] of deck.slides.entries()) {
    pageTokens = (html: string) => html.replaceAll('{{page}}', String(slideIndex + 1)).replaceAll('{{total}}', String(deck.slides.length));
    const s = pptx.addSlide();
    if (slide.hidden) s.hidden = true;
    await applyBackground(s, resolveBackground(deck, slide), deck.size.w, deck.size.h, opts);
    const layout = deck.layouts.find((l) => l.id === slide.layoutId);
    const master = deck.masters.find((m) => m.id === layout?.masterId) ?? deck.masters[0];
    for (const el of [...(master?.elements ?? []), ...(layout?.elements ?? []), ...slide.elements]) {
      await addElement(pptx, s, el, opts, warn);
    }
    if (slide.notes.trim()) s.addNotes(slide.notes);
    if (slide.timeline?.length) warn('Animations stay in SlideCraft for now; the .pptx keeps slides, transitions and notes.');
  }

  const buffer = (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer;
  const blob = await postProcess(buffer, deck, warn);
  return { blob, warnings: [...warnings] };
}
