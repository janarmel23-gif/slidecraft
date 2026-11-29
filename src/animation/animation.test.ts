import { beforeEach, describe, expect, it } from 'vitest';
import { buildSchedule, clickNumbers } from './schedule';
import { EFFECTS, getEffect } from './effects';
import { TRANSITIONS } from './transitions';
import { matchElements } from './morph';
import { migrate } from '../model/migrations';
import { createPresentation, createShape, duplicateSlide } from '../model/factories';
import { getCurrentSlide, useEditor } from '../store/editorStore';
import { animatePage, setElementEffect, setTransition } from '../store/animationActions';
import type { AnimationStep } from '../model/types';

const step = (id: string, trigger: AnimationStep['trigger'], durationMs = 500, delayMs = 0): AnimationStep => ({
  id,
  elementId: `el-${id}`,
  type: 'entrance',
  effect: 'fade',
  trigger,
  durationMs,
  delayMs,
});

describe('buildSchedule (PowerPoint timing rules)', () => {
  it('auto-plays steps before the first click and chains with/after previous', () => {
    const s = buildSchedule([
      step('a', 'afterPrev', 500),
      step('b', 'withPrev', 300, 100),
      step('c', 'afterPrev', 400),
      step('d', 'onClick', 200),
      step('e', 'withPrev', 200),
    ]);
    expect(s.autoStart).toBe(true);
    expect(s.groups).toHaveLength(2);
    const [g0, g1] = s.groups;
    expect(g0.map((x) => [x.start, x.end])).toEqual([[0, 500], [100, 400], [400, 800]]);
    expect(g1.map((x) => [x.start, x.end])).toEqual([[0, 200], [0, 200]]);
  });

  it('starts with a click group when the first step is On click', () => {
    const s = buildSchedule([step('a', 'onClick'), step('b', 'onClick')]);
    expect(s.autoStart).toBe(false);
    expect(s.groups).toHaveLength(2);
    const n = clickNumbers([step('a', 'onClick'), step('b', 'onClick')]);
    expect([n.get('a'), n.get('b')]).toEqual([1, 2]);
  });

  it('numbers automatic steps 0', () => {
    const n = clickNumbers([step('a', 'afterPrev'), step('b', 'onClick')]);
    expect([n.get('a'), n.get('b')]).toEqual([0, 1]);
  });
});

describe('effect and transition catalogs', () => {
  it('has unique ids and builds keyframes for every effect and direction', () => {
    const ids = EFFECTS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of EFFECTS) {
      for (const direction of e.directions ?? ['left' as const]) {
        const { keyframes } = e.build({ w: 400, h: 200, slideW: 1920, slideH: 1080, rotation: 15, direction, distance: 300, textLength: 12 });
        expect(keyframes.length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(EFFECTS.filter((e) => e.type === 'entrance').length).toBeGreaterThanOrEqual(15);
  });

  it('entrances end visible and exits end hidden', () => {
    const ctx = { w: 100, h: 100, slideW: 1920, slideH: 1080, rotation: 0, direction: 'left' as const, distance: 100, textLength: 5 };
    for (const id of ['fade', 'rise', 'pop', 'blur']) {
      const kf = getEffect(id)!.build(ctx).keyframes;
      expect(kf[kf.length - 1].opacity).toBe(1);
    }
    for (const id of ['fadeOut', 'sink', 'shrink', 'zoomOut']) {
      const kf = getEffect(id)!.build(ctx).keyframes;
      expect(kf[kf.length - 1].opacity).toBe(0);
    }
  });

  it('builds frames for every transition', () => {
    for (const t of TRANSITIONS) {
      for (const d of t.directions ?? ['right' as const]) expect(t.build(d).easing).toBeTruthy();
    }
  });
});

describe('model and store integration', () => {
  beforeEach(() => useEditor.getState().load(createPresentation()));
  const st = () => useEditor.getState();

  it('migrates v1 per-element animations into the slide timeline', () => {
    const deck = createPresentation() as unknown as Record<string, unknown>;
    const slides = deck.slides as Record<string, unknown>[];
    const el = (slides[0].elements as Record<string, unknown>[])[0];
    el.animations = [{ id: 'a1', type: 'entrance', effect: 'fade', trigger: 'onClick', delayMs: 0, durationMs: 500 }];
    delete slides[0].timeline;
    deck.version = 1;
    const out = migrate(deck);
    expect(out.version).toBe(2);
    expect(out.slides[0].timeline).toEqual([expect.objectContaining({ id: 'a1', elementId: el.id })]);
    expect('animations' in out.slides[0].elements[0]).toBe(false);
  });

  it('replaces an element effect of the same type instead of stacking', () => {
    const shape = createShape(st().deck!.theme, 'rect');
    st().addElement(shape);
    setElementEffect([shape.id], 'rise');
    setElementEffect([shape.id], 'pop');
    setElementEffect([shape.id], 'spin');
    const tl = getCurrentSlide(st())!.timeline;
    expect(tl.map((s) => s.effect)).toEqual(['pop', 'spin']);
    expect(tl[0].trigger).toBe('afterPrev'); // entrance plays automatically
    expect(tl[1].trigger).toBe('onClick');
  });

  it('removes steps when their element is deleted, and undo brings both back', () => {
    const shape = createShape(st().deck!.theme, 'rect');
    st().addElement(shape);
    setElementEffect([shape.id], 'fade');
    st().select([shape.id]);
    st().deleteSelected();
    expect(getCurrentSlide(st())!.timeline).toHaveLength(0);
    st().undo();
    expect(getCurrentSlide(st())!.timeline).toHaveLength(1);
  });

  it('copies animations with duplicated slides and pasted elements', () => {
    const shape = createShape(st().deck!.theme, 'rect');
    st().addElement(shape);
    setElementEffect([shape.id], 'wipe');
    const dup = duplicateSlide(getCurrentSlide(st())!);
    expect(dup.timeline).toHaveLength(1);
    expect(dup.elements.some((e) => e.id === dup.timeline[0].elementId)).toBe(true);
    expect(dup.timeline[0].elementId).not.toBe(shape.id);

    st().select([shape.id]);
    st().copy();
    st().paste();
    expect(getCurrentSlide(st())!.timeline).toHaveLength(2);
  });

  it('animates a page in reading order with a stagger', () => {
    animatePage('rise');
    const tl = getCurrentSlide(st())!.timeline;
    expect(tl.length).toBe(getCurrentSlide(st())!.elements.length);
    expect(tl.map((s) => s.trigger)).toEqual(['afterPrev', 'withPrev']);
    expect(tl[1].delayMs).toBe(150);
  });

  it('sets transitions with sensible defaults and can apply to all slides', () => {
    st().addSlide();
    setTransition({ kind: 'push' });
    const cur = getCurrentSlide(st())!;
    expect(cur.transition).toMatchObject({ kind: 'push', durationMs: 800, direction: 'right' });
    expect(st().deck!.slides[0].transition.kind).toBe('none');
    setTransition({ kind: 'fade' }, true);
    expect(st().deck!.slides.every((s) => s.transition.kind === 'fade')).toBe(true);
  });

  it('matches morph objects by id, then by name and type', () => {
    const deck = createPresentation();
    const a = deck.slides[0];
    const b = duplicateSlide(a);
    const pairs = matchElements(a, b);
    expect(pairs.size).toBe(a.elements.length);
    expect(pairs.get(b.elements[0].id)?.id).toBe(a.elements[0].id);
  });
});

describe('writing effects', () => {
  it('splits text into whole words and letters, keeping formatting, and restores it', async () => {
    const { splitText } = await import('./writing');
    const div = document.createElement('div');
    div.innerHTML = '<p>Hello <strong>big</strong> world</p>';
    const { units, restore } = splitText(div, 'chars');
    expect(units.map((u) => u.textContent).join('')).toBe('Hellobigworld');
    expect(div.querySelectorAll('.sc-word')).toHaveLength(3);
    expect(div.querySelector('strong .sc-word')).toBeTruthy();
    restore();
    expect(div.innerHTML).toBe('<p>Hello <strong>big</strong> world</p>');
  });

  it('keeps writing effects in their own group', async () => {
    const { writingEffects, effectsOfType } = await import('./effects');
    expect(writingEffects().map((e) => e.id)).toEqual(expect.arrayContaining(['writeOn', 'typeOn', 'wordByWord', 'letterBounce', 'drawIn', 'highlighter', 'underlineDraw']));
    expect(effectsOfType('entrance').some((e) => e.group === 'writing')).toBe(false);
  });

  it('chalkboard decks are handwritten one text box at a time', async () => {
    const { generateDeck } = await import('../templates/generator');
    const deck = generateDeck({ blueprintId: 'science-lab', styleId: 'chalkboard', animate: true });
    const steps = deck.slides[0].timeline;
    const writes = steps.filter((s) => s.effect === 'writeOn');
    expect(writes.length).toBeGreaterThanOrEqual(2);
    expect(writes.every((s) => s.trigger === 'afterPrev')).toBe(true);
    expect(writes.every((s) => s.durationMs >= 500 && s.durationMs <= 2400)).toBe(true);
  });
});
