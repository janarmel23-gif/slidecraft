import { describe, expect, it } from 'vitest';
import { cloneElement, createImage, createPresentation, createShape } from './factories';
import { migrate } from './migrations';
import { SCHEMA_VERSION } from './types';
import { History } from '../store/history';
import { produceWithPatches } from 'immer';

describe('factories', () => {
  it('scales layout placeholders to the slide size', () => {
    const square = createPresentation({ size: { w: 1080, h: 1080 } });
    const title = square.layouts[0].placeholders[0];
    expect(title.x + title.w).toBeLessThanOrEqual(1080);
  });

  it('fits images into 60% of the slide, centered, keeping aspect ratio', () => {
    const img = createImage('x.png', { w: 4000, h: 2000 }, { w: 1920, h: 1080 });
    expect(img.w).toBe(1152);
    expect(img.h).toBe(576);
    expect(img.x).toBe((1920 - 1152) / 2);
  });

  it('clones with fresh ids and an offset', () => {
    const deck = createPresentation();
    const s = createShape(deck.theme, 'star5');
    const c = cloneElement(s, 40);
    expect(c.id).not.toBe(s.id);
    expect(c.x).toBe(s.x + 40);
  });
});

describe('migrations', () => {
  it('accepts current decks and rejects newer ones', () => {
    const deck = createPresentation();
    expect(migrate(structuredClone(deck)).id).toBe(deck.id);
    expect(() => migrate({ ...deck, version: SCHEMA_VERSION + 1 })).toThrow(/newer/);
    expect(() => migrate(null)).toThrow();
  });
});

describe('history', () => {
  it('groups batched edits into one undo step', () => {
    const h = new History();
    let state = { a: 0, b: 0 };
    const edit = (fn: (d: typeof state) => void) => {
      const [next, patches, inverse] = produceWithPatches(state, fn);
      h.record({ patches, inverse, at: Date.now() });
      state = next;
    };
    h.beginBatch();
    edit((d) => void (d.a = 1));
    edit((d) => void (d.b = 2));
    h.endBatch();
    expect(h.past).toHaveLength(1);
    state = h.undo(state);
    expect(state).toEqual({ a: 0, b: 0 });
    state = h.redo(state);
    expect(state).toEqual({ a: 1, b: 2 });
  });
});
