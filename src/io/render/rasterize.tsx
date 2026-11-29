import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import type { Presentation, Slide, SlideElement } from '../../model/types';
import { SlideView } from '../../render/SlideView';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

/** Wait until every picture inside `root` has loaded (uploads resolve asynchronously). */
async function settle(root: HTMLElement, timeoutMs = 4000) {
  const end = Date.now() + timeoutMs;
  await frame();
  await frame();
  while (Date.now() < end) {
    const imgs = Array.from(root.querySelectorAll('img'));
    const pending = imgs.filter((i) => !i.complete || !i.getAttribute('src'));
    if (!pending.length) break;
    await sleep(60);
  }
  await Promise.all(Array.from(root.querySelectorAll('img')).map((i) => i.decode?.().catch(() => undefined)));
  await document.fonts?.ready;
}

export interface RenderOptions {
  /** Output pixels per slide pixel (1 = slide size, e.g. 1920×1080). */
  pixelRatio?: number;
  /** Transparent background (PNG only); otherwise slides keep their own background. */
  transparent?: boolean;
  /** Called before each slide is rendered (0-based index, total). */
  onProgress?: (done: number, total: number) => void;
}

/**
 * Render slides off-screen and rasterise them one at a time.
 * `each` receives a canvas for every slide; keep the work there light to save memory.
 */
export async function renderSlides(
  deck: Presentation,
  slides: Slide[],
  each: (canvas: HTMLCanvasElement, slide: Slide, index: number) => Promise<void> | void,
  opts: RenderOptions = {},
) {
  const { toCanvas, getFontEmbedCSS } = await import('html-to-image');
  let fontEmbedCSS: string | undefined;
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  Object.assign(host.style, { position: 'fixed', left: '-100000px', top: '0', width: `${deck.size.w}px`, height: `${deck.size.h}px`, pointerEvents: 'none' });
  host.className = 'sc-render-host';
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    for (let i = 0; i < slides.length; i++) {
      opts.onProgress?.(i, slides.length);
      const slide = opts.transparent ? { ...slides[i], background: { kind: 'solid' as const, color: 'transparent' } } : slides[i];
      flushSync(() => root.render(<SlideView deck={deck} slide={slide} />));
      await settle(host);
      const node = host.firstElementChild as HTMLElement;
      if (opts.transparent) node.style.background = 'transparent';
      // Web fonts are downloaded and embedded once per export, then reused for every slide.
      fontEmbedCSS ??= await getFontEmbedCSS(node).catch(() => '');
      const canvas = await toCanvas(node, {
        fontEmbedCSS,
        width: deck.size.w,
        height: deck.size.h,
        pixelRatio: opts.pixelRatio ?? 1,
        cacheBust: false,
        // Google Fonts stylesheets are cross-origin; html-to-image fetches and inlines them.
        skipAutoScale: true,
        backgroundColor: opts.transparent ? undefined : '#ffffff',
      });
      await each(canvas, slides[i], i);
    }
  } finally {
    root.unmount();
    host.remove();
  }
}

const toBlob = (c: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode the image.'))), type, quality));

export type ImageFormat = 'png' | 'jpg';

/** One image per slide. A single slide downloads as a file; several come as a .zip. */
export async function exportImages(
  deck: Presentation,
  slides: Slide[],
  format: ImageFormat,
  opts: RenderOptions = {},
): Promise<{ blob: Blob; ext: string }> {
  const type = format === 'png' ? 'image/png' : 'image/jpeg';
  const files: { name: string; blob: Blob }[] = [];
  await renderSlides(
    deck,
    slides,
    async (canvas, s) => {
      const n = deck.slides.indexOf(s) + 1;
      files.push({ name: `slide-${String(n).padStart(2, '0')}.${format}`, blob: await toBlob(canvas, type, 0.92) });
    },
    { ...opts, transparent: format === 'png' && opts.transparent },
  );
  if (files.length === 1) return { blob: files[0].blob, ext: format };
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  files.forEach((f) => zip.file(f.name, f.blob));
  return { blob: await zip.generateAsync({ type: 'blob' }), ext: 'zip' };
}

/** A PDF with one page per slide (page size = slide size), optionally with speaker notes pages. */
export async function exportPdf(deck: Presentation, slides: Slide[], opts: RenderOptions & { notes?: boolean } = {}): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const { w, h } = deck.size;
  // 1 slide px = 0.75 pt keeps a 1920×1080 slide at 1440×810 pt (20×11.25 in, like PowerPoint).
  const pw = w * 0.75;
  const ph = h * 0.75;
  const orientation = w >= h ? 'landscape' : 'portrait';
  const pdf = new jsPDF({ orientation, unit: 'pt', format: [pw, ph], compress: true });
  pdf.setProperties({ title: deck.title, creator: 'SlideCraft' });
  let first = true;
  await renderSlides(
    deck,
    slides,
    (canvas, slide) => {
      if (!first) pdf.addPage([pw, ph], orientation);
      first = false;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, ph, undefined, 'FAST');
      if (opts.notes && slide.notes.trim()) {
        pdf.addPage([pw, ph], orientation);
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.8), 'JPEG', pw * 0.2, ph * 0.05, pw * 0.6, ph * 0.6, undefined, 'FAST');
        pdf.setFontSize(Math.round(ph / 40));
        pdf.text(pdf.splitTextToSize(slide.notes, pw * 0.8), pw * 0.1, ph * 0.72);
      }
    },
    { pixelRatio: opts.pixelRatio ?? 1, onProgress: opts.onProgress },
  );
  return pdf.output('blob');
}

// ------------------------------------------------------------------ Selected elements only
/** Bounding box of elements on the slide, rotation included, rounded outwards to whole pixels. */
export function elementsBounds(els: SlideElement[]): { x: number; y: number; w: number; h: number } | null {
  if (!els.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const el of els) {
    const cx = el.x + el.w / 2;
    const cy = el.y + el.h / 2;
    const a = (el.rotation * Math.PI) / 180;
    const cos = Math.abs(Math.cos(a));
    const sin = Math.abs(Math.sin(a));
    const hw = (el.w * cos + el.h * sin) / 2;
    const hh = (el.w * sin + el.h * cos) / 2;
    x0 = Math.min(x0, cx - hw);
    y0 = Math.min(y0, cy - hh);
    x1 = Math.max(x1, cx + hw);
    y1 = Math.max(y1, cy + hh);
  }
  const x = Math.floor(x0);
  const y = Math.floor(y0);
  return { x, y, w: Math.max(1, Math.ceil(x1) - x), h: Math.max(1, Math.ceil(y1) - y) };
}

/**
 * A deck and slide that contain only `els`, cropped to their bounding box, with no master or
 * layout decorations. Used to download one element, or save it to the Brand Kit.
 */
export function selectionDeck(deck: Presentation, els: SlideElement[], transparent: boolean): { deck: Presentation; slide: Slide } | null {
  const b = elementsBounds(els);
  if (!b) return null;
  const blank = { kind: 'solid' as const, color: transparent ? 'transparent' : '#ffffff' };
  const slide: Slide = {
    id: '__selection',
    layoutId: deck.layouts[0]?.id ?? '__none',
    background: blank,
    elements: els.map((el) => ({ ...el, x: el.x - b.x, y: el.y - b.y, hidden: false })),
    timeline: [],
    notes: '',
    transition: { kind: 'none', durationMs: 0 },
    advance: { onClick: true },
  };
  const mini: Presentation = {
    ...deck,
    size: { w: b.w, h: b.h },
    masters: deck.masters.map((m) => ({ ...m, elements: [], background: blank })),
    layouts: deck.layouts.map((l) => ({ ...l, elements: [], placeholders: [], background: undefined })),
    slides: [slide],
  };
  return { deck: mini, slide };
}

/** Rasterise only the given elements (cropped to them). PNG can keep a transparent background. */
export async function exportSelectionImage(
  deck: Presentation,
  els: SlideElement[],
  format: ImageFormat,
  opts: { pixelRatio?: number; transparent?: boolean; maxSide?: number } = {},
): Promise<Blob> {
  const transparent = format === 'png' && !!opts.transparent;
  const sel = selectionDeck(deck, els, transparent);
  if (!sel) throw new Error('Select something on the slide first.');
  let ratio = opts.pixelRatio ?? 2;
  if (opts.maxSide) ratio = Math.min(ratio, opts.maxSide / Math.max(sel.deck.size.w, sel.deck.size.h));
  let out: Blob | null = null;
  await renderSlides(
    sel.deck,
    [sel.slide],
    async (canvas) => {
      out = await toBlob(canvas, format === 'png' ? 'image/png' : 'image/jpeg', 0.92);
    },
    { pixelRatio: Math.max(0.1, ratio), transparent },
  );
  return out!;
}
