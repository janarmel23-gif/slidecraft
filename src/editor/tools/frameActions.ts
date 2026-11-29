import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { buildFrame, coverCrop, framePlan } from '../../model/frame';
import type { ImageElement, SlideElement } from '../../model/types';
import { db } from '../../storage/db';
import { ASSET_PREFIX, isAssetSrc, resolveAsset } from '../../storage/assets';

/** Pixel size of a picture (uploads read it from the library, URLs are loaded). */
export async function naturalSize(src: string): Promise<{ w: number; h: number } | undefined> {
  if (!src) return undefined;
  if (isAssetSrc(src)) {
    const rec = await db.assets.get(src.slice(ASSET_PREFIX.length));
    if (rec?.width && rec.height) return { w: rec.width, h: rec.height };
  }
  try {
    const url = await resolveAsset(src);
    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth ? { w: img.naturalWidth, h: img.naturalHeight } : undefined);
      img.onerror = () => resolve(undefined);
      img.src = url;
    });
  } catch {
    return undefined;
  }
}

const selectedElements = (): SlideElement[] => {
  const st = useEditor.getState();
  const slide = getCurrentSlide(st);
  return slide?.elements.filter((e) => st.selectedIds.includes(e.id)) ?? [];
};

/** True when the selection can become a frame (one shape or drawing, plus at most one picture). */
export const canChangeToFrame = (selected: SlideElement[] = selectedElements()) => framePlan(selected) !== null;

/** Canva's "Change to frame": the shape or drawing becomes a frame, with the selected photo inside. */
export async function changeToFrame() {
  const selected = selectedElements();
  const plan = framePlan(selected);
  if (!plan) return;
  const natural = plan.image ? await naturalSize(plan.image.src) : undefined;
  useEditor.getState().replaceElements(
    selected.map((e) => e.id),
    buildFrame(plan, natural),
  );
}

/** Put a picture into a frame, filling it (centred). */
export async function fillFrame(frameId: string, src: string, natural?: { w: number; h: number }) {
  const size = natural ?? (await naturalSize(src));
  useEditor.getState().updateElements(
    [frameId],
    (el) => {
      if (el.type !== 'image') return;
      el.src = src;
      if (size) el.crop = coverCrop(el.w / el.h, size.w / size.h);
      else delete el.crop;
    },
  );
}

/** The topmost frame under a slide point, if any (for dropping photos into frames). */
export function frameAt(point: { x: number; y: number }): ImageElement | undefined {
  const slide = getCurrentSlide(useEditor.getState());
  if (!slide) return undefined;
  for (let i = slide.elements.length - 1; i >= 0; i--) {
    const el = slide.elements[i];
    if (el.type !== 'image' || !el.frame || el.locked || el.hidden) continue;
    if (point.x >= el.x && point.x <= el.x + el.w && point.y >= el.y && point.y <= el.y + el.h) return el;
  }
  return undefined;
}

/** The selected frame, when exactly one frame is selected. */
export function selectedFrame(): ImageElement | undefined {
  const sel = selectedElements();
  return sel.length === 1 && sel[0].type === 'image' && sel[0].frame ? sel[0] : undefined;
}

/** Turn a frame back into an ordinary rectangular picture. */
export function removeFrame(id: string) {
  useEditor.getState().updateElements([id], (el) => {
    if (el.type === 'image') delete el.frame;
  });
}
