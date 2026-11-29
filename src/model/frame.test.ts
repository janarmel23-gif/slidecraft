import { beforeEach, describe, expect, it } from 'vitest';
import { buildFrame, coverCrop, cropUnder, framePlan, frameSvg, strokePath } from './frame';
import { createImage, createPresentation, createShape } from './factories';
import type { DrawingElement, ImageElement } from './types';
import { getCurrentSlide, useEditor } from '../store/editorStore';
import { elementsBounds, selectionDeck } from '../io/render/rasterize';
import { speakerNotesPrompt } from '../ai/local/tasks';

const deck = () => createPresentation({ title: 'Frames' });

function photo(x: number, y: number, w: number, h: number): ImageElement {
  return { ...createImage('asset:pic', { w, h }, { w: 4000, h: 4000 }), x, y, w, h };
}
function drawing(): DrawingElement {
  return { id: 'd1', name: 'Drawing', type: 'drawing', x: 100, y: 100, w: 200, h: 100, rotation: 0, opacity: 1, viewW: 200, viewH: 100, strokes: [{ points: [0, 0, 100, 50, 200, 100], color: '#000', width: 12, opacity: 1 }] };
}

describe('frames', () => {
  it('turns strokes into SVG paths', () => {
    expect(strokePath([0, 0, 10, 5, 20, 10])).toBe('M0 0L10 5 20 10');
    expect(strokePath([5, 5])).toMatch(/^M5 5L5\.1 5$/); // a dot still shows
    const svg = frameSvg({ kind: 'strokes', viewW: 200, viewH: 100, strokes: [{ points: [0, 0, 1, 1], width: 12 }] }, { w: 400, h: 200 });
    expect(svg).toContain('viewBox="0 0 200 100"');
    expect(svg).toContain('width="400"');
    expect(svg).toContain('stroke-width="12"');
  });

  it('crops a wide photo to fill a square frame, centred', () => {
    expect(coverCrop(1, 2)).toEqual({ x: 0.25, y: 0, w: 0.5, h: 1 });
    expect(coverCrop(2, 1)).toEqual({ x: 0, y: 0.25, w: 1, h: 0.5 });
  });

  it('keeps the part of the photo that was under the shape', () => {
    const img = photo(0, 0, 1000, 500);
    const c = cropUnder({ x: 250, y: 100, w: 500, h: 250 }, img, { w: 1000, h: 500 });
    expect(c).toEqual({ x: 0.25, y: 0.2, w: 0.5, h: 0.5 });
  });

  it('fills the frame when the shape reaches past the photo', () => {
    const img = photo(0, 0, 400, 200);
    const c = cropUnder({ x: 300, y: 100, w: 400, h: 400 }, img, { w: 400, h: 200 });
    expect(c).toEqual(coverCrop(1, 2));
  });

  it('accepts one shape or drawing plus at most one photo', () => {
    const d = deck();
    const shape = createShape(d.theme, 'heart');
    expect(framePlan([shape])?.source).toBe(shape);
    expect(framePlan([shape, photo(0, 0, 10, 10)])?.image).toBeTruthy();
    expect(framePlan([drawing()])).not.toBeNull();
    expect(framePlan([photo(0, 0, 10, 10)])).toBeNull();
    expect(framePlan([shape, createShape(d.theme, 'rect')])).toBeNull();
    expect(framePlan([shape, photo(0, 0, 1, 1), photo(0, 0, 1, 1)])).toBeNull();
    expect(framePlan([{ ...shape, locked: true }])).toBeNull();
  });

  it('builds a frame that keeps the shape id and position', () => {
    const d = deck();
    const shape = { ...createShape(d.theme, 'ellipse'), x: 10, y: 20, w: 300, h: 200, rotation: 15 };
    const empty = buildFrame({ source: shape });
    expect(empty).toMatchObject({ id: shape.id, type: 'image', src: '', x: 10, y: 20, w: 300, h: 200, rotation: 15, frame: { kind: 'shape', shape: 'ellipse' } });
    const filled = buildFrame({ source: drawing(), image: photo(0, 0, 400, 400) }, { w: 400, h: 400 });
    expect(filled.src).toBe('asset:pic');
    expect(filled.frame?.kind).toBe('strokes');
    expect(filled.crop).toEqual({ x: 0.25, y: 0.25, w: 0.5, h: 0.25 });
  });
});

describe('replaceElements (Change to frame)', () => {
  const st = () => useEditor.getState();
  beforeEach(() => st().load(deck()));

  it('swaps shape + photo for one frame in a single undo step', () => {
    const shape = createShape(st().deck!.theme, 'star5');
    const img = photo(0, 0, 800, 600);
    st().addElement(img);
    st().addElement(shape);
    const before = getCurrentSlide(st())!.elements.length;
    st().update((d) => {
      d.slides[0].timeline.push({ id: 'a1', elementId: img.id, type: 'entrance', effect: 'fade', trigger: 'onClick', delayMs: 0, durationMs: 500 });
      d.slides[0].timeline.push({ id: 'a2', elementId: shape.id, type: 'entrance', effect: 'rise', trigger: 'onClick', delayMs: 0, durationMs: 500 });
    });
    st().replaceElements([shape.id, img.id], buildFrame({ source: shape, image: img }, { w: 800, h: 600 }));
    const slide = getCurrentSlide(st())!;
    expect(slide.elements).toHaveLength(before - 1);
    const frame = slide.elements.find((e) => e.id === shape.id) as ImageElement;
    expect(frame.type).toBe('image');
    expect(frame.frame).toEqual({ kind: 'shape', shape: 'star5' });
    expect(slide.timeline.map((t) => t.id)).toEqual(['a2']);
    expect(st().selectedIds).toEqual([shape.id]);
    st().undo();
    expect(getCurrentSlide(st())!.elements).toHaveLength(before);
  });
});

describe('download / save the selection only', () => {
  it('measures rotated elements', () => {
    const d = deck();
    const s = { ...createShape(d.theme, 'rect'), x: 100, y: 100, w: 100, h: 100, rotation: 45 };
    const b = elementsBounds([s])!;
    expect(b.w).toBe(142); // 79.3 … 220.7, rounded outwards
    expect(b.x).toBe(79);
  });

  it('builds a deck cropped to the selection with no master decorations', () => {
    const d = deck();
    d.masters[0].elements.push(createShape(d.theme, 'rect'));
    const s = { ...createShape(d.theme, 'rect'), x: 300, y: 200, w: 120, h: 80 };
    const sel = selectionDeck(d, [s], true)!;
    expect(sel.deck.size).toEqual({ w: 120, h: 80 });
    expect(sel.slide.elements[0]).toMatchObject({ x: 0, y: 0 });
    expect(sel.deck.masters.every((m) => m.elements.length === 0)).toBe(true);
    expect(sel.slide.background).toEqual({ kind: 'solid', color: 'transparent' });
    expect(selectionDeck(d, [], false)).toBeNull();
  });
});

describe('speaker notes prompt', () => {
  it('uses the custom prompt when given', () => {
    expect(speakerNotesPrompt('Water cycle', 'Science', '')).toContain('3 short sentences');
    const p = speakerNotesPrompt('Water cycle', 'Science', 'add an analogy from cooking');
    expect(p).toContain('add an analogy from cooking');
    expect(p).not.toContain('3 short sentences');
  });
});
