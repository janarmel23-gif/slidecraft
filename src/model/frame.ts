/**
 * Frames (Canva-style "Change to frame"): a picture clipped to a shape or to freehand strokes.
 * Pure logic, shared by the renderer, the editor and tests.
 */
import type { DrawingElement, ImageElement, ImageFrame, ShapeElement, SlideElement } from './types';
import { SHAPE_PATHS } from './shapes';

type Crop = NonNullable<ImageElement['crop']>;

/** "M x y L x y …" for one freehand stroke (a single point becomes a dot). */
export function strokePath(points: number[]): string {
  if (points.length < 2) return '';
  const pts: string[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) pts.push(`${+points[i].toFixed(1)} ${+points[i + 1].toFixed(1)}`);
  if (pts.length === 1) pts.push(`${+(points[0] + 0.1).toFixed(1)} ${+points[1].toFixed(1)}`);
  return `M${pts[0]}L${pts.slice(1).join(' ')}`;
}

/** The frame as a white-on-transparent SVG, stretched to the element box (or to `size`, for canvases). */
export function frameSvg(frame: ImageFrame, size?: { w: number; h: number }): string {
  const dims = size ? ` width="${Math.round(size.w)}" height="${Math.round(size.h)}"` : '';
  if (frame.kind === 'shape') {
    return `<svg xmlns="http://www.w3.org/2000/svg"${dims} viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${SHAPE_PATHS[frame.shape]}" fill="#fff"/></svg>`;
  }
  const paths = frame.strokes
    .map((s) => `<path d="${strokePath(s.points)}" stroke-width="${+s.width.toFixed(1)}"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg"${dims} viewBox="0 0 ${frame.viewW} ${frame.viewH}" preserveAspectRatio="none"><g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
}

const maskCache = new Map<string, string>();
/** CSS mask-image value for a frame (cached; frames rarely change). */
export function frameMaskUrl(frame: ImageFrame): string {
  const svg = frameSvg(frame);
  let url = maskCache.get(svg);
  if (!url) {
    url = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
    if (maskCache.size > 200) maskCache.clear();
    maskCache.set(svg, url);
  }
  return url;
}

export function frameFromElement(el: ShapeElement | DrawingElement): ImageFrame {
  if (el.type === 'shape') return { kind: 'shape', shape: el.shape };
  return { kind: 'strokes', viewW: el.viewW, viewH: el.viewH, strokes: el.strokes.map((s) => ({ points: [...s.points], width: s.width })) };
}

/** Crop that fills a box of aspect `boxAspect` with a picture of aspect `srcAspect`, centred. */
export function coverCrop(boxAspect: number, srcAspect: number): Crop {
  if (!(boxAspect > 0) || !(srcAspect > 0)) return { x: 0, y: 0, w: 1, h: 1 };
  if (srcAspect > boxAspect) {
    const w = boxAspect / srcAspect;
    return { x: (1 - w) / 2, y: 0, w, h: 1 };
  }
  const h = srcAspect / boxAspect;
  return { x: 0, y: (1 - h) / 2, w: 1, h };
}

/**
 * Crop for a picture that moves into `box` while keeping the part of it that sat under the box
 * in place. When the box reaches past the picture's edges, the picture fills the box instead.
 * `natural` is the picture's pixel size, when known.
 */
export function cropUnder(box: { x: number; y: number; w: number; h: number }, image: ImageElement, natural?: { w: number; h: number }): Crop {
  const base: Crop = image.crop ?? (natural ? coverCrop(image.w / image.h, natural.w / natural.h) : { x: 0, y: 0, w: 1, h: 1 });
  const fx = (box.x - image.x) / image.w;
  const fy = (box.y - image.y) / image.h;
  const c: Crop = { x: base.x + fx * base.w, y: base.y + fy * base.h, w: (box.w / image.w) * base.w, h: (box.h / image.h) * base.h };
  const e = 0.002;
  if (c.x >= -e && c.y >= -e && c.x + c.w <= 1 + e && c.y + c.h <= 1 + e && c.w > 0 && c.h > 0) {
    return { x: Math.max(0, c.x), y: Math.max(0, c.y), w: Math.min(c.w, 1), h: Math.min(c.h, 1) };
  }
  const srcAspect = natural ? natural.w / natural.h : image.w / base.w / (image.h / base.h);
  return coverCrop(box.w / box.h, srcAspect);
}

export interface FramePlan {
  /** The shape or drawing that becomes the frame (its id, position and animations are kept). */
  source: ShapeElement | DrawingElement;
  /** A picture to put inside the frame, if one is selected too. */
  image?: ImageElement;
}

/** "Change to frame" works on one shape or drawing, optionally together with one picture. */
export function framePlan(selected: SlideElement[]): FramePlan | null {
  const sources = selected.filter((e): e is ShapeElement | DrawingElement => e.type === 'shape' || (e.type === 'drawing' && e.strokes.length > 0));
  const images = selected.filter((e): e is ImageElement => e.type === 'image');
  if (sources.length !== 1 || images.length > 1 || sources.length + images.length !== selected.length) return null;
  if (selected.some((e) => e.locked)) return null;
  return { source: sources[0], image: images[0] };
}

/** Build the framed picture that replaces the plan's elements. */
export function buildFrame(plan: FramePlan, natural?: { w: number; h: number }): ImageElement {
  const { source, image } = plan;
  const box = { x: source.x, y: source.y, w: source.w, h: source.h };
  return {
    id: source.id,
    name: 'Frame',
    type: 'image',
    ...box,
    rotation: source.rotation,
    opacity: image?.opacity ?? source.opacity,
    src: image?.src ?? '',
    frame: frameFromElement(source),
    ...(image ? { crop: cropUnder(box, image, natural) } : {}),
    ...(image?.filters ? { filters: { ...image.filters } } : {}),
    ...(image?.flipX ? { flipX: true } : {}),
    ...(image?.flipY ? { flipY: true } : {}),
    ...(source.effects ? { effects: source.effects } : {}),
    ...(source.link ? { link: source.link } : {}),
  };
}
