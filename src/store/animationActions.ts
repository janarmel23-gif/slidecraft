import { getCurrentSlide, useEditor } from './editorStore';
import { uid } from '../model/factories';
import { DEFAULT_MOTION_DISTANCE, getEffect } from '../animation/effects';
import { getTransition } from '../animation/transitions';
import type { AnimationStep, AnimationType, Slide, Transition } from '../model/types';

/** Mutate the current slide's timeline as one undoable change. */
function editTimeline(fn: (timeline: AnimationStep[], slide: Slide) => void, key?: string) {
  const { currentSlideId, update } = useEditor.getState();
  update(
    (d) => {
      const slide = d.slides.find((s) => s.id === currentSlideId) ?? d.slides[0];
      if (slide) fn(slide.timeline, slide as Slide);
    },
    { key },
  );
}

export function newStep(elementId: string, effectId: string): AnimationStep | null {
  const def = getEffect(effectId);
  if (!def) return null;
  return {
    id: uid(),
    elementId,
    type: def.type,
    effect: def.id,
    // Canva-style: entrances play automatically one after another; the rest wait for a click.
    trigger: def.type === 'entrance' ? 'afterPrev' : 'onClick',
    delayMs: 0,
    durationMs: def.durationMs,
    ...(def.defaultDirection ? { direction: def.defaultDirection } : {}),
    ...(def.type === 'motionPath' ? { distance: DEFAULT_MOTION_DISTANCE } : {}),
  };
}

/**
 * Give elements an effect of the effect's type, replacing any effect of that type they
 * already have (keeping its timing and position in the timeline).
 */
export function setElementEffect(elementIds: string[], effectId: string) {
  const def = getEffect(effectId);
  if (!def) return;
  editTimeline((timeline) => {
    for (const elementId of elementIds) {
      const existing = timeline.find((s) => s.elementId === elementId && s.type === def.type);
      if (existing) {
        existing.effect = def.id;
        existing.durationMs = def.durationMs;
        if (def.defaultDirection) existing.direction ??= def.defaultDirection;
        else delete existing.direction;
      } else {
        const step = newStep(elementId, effectId);
        if (step) timeline.push(step);
      }
    }
  });
}

export function removeElementEffect(elementIds: string[], type: AnimationType) {
  editTimeline((timeline, slide) => {
    slide.timeline = timeline.filter((s) => !(elementIds.includes(s.elementId) && s.type === type));
  });
}

export function updateSteps(stepIds: string[], patch: Partial<AnimationStep>, key?: string) {
  editTimeline((timeline) => {
    for (const s of timeline) if (stepIds.includes(s.id)) Object.assign(s, patch);
  }, key);
}

export function removeStep(stepId: string) {
  editTimeline((timeline, slide) => {
    slide.timeline = timeline.filter((s) => s.id !== stepId);
  });
}

export function moveStep(from: number, to: number) {
  if (from === to) return;
  editTimeline((timeline) => {
    const [s] = timeline.splice(from, 1);
    timeline.splice(to, 0, s);
  });
}

/** Elements in reading order: top to bottom, then left to right. */
function readingOrder(slide: Slide) {
  const rowTolerance = 40;
  return slide.elements
    .filter((e) => !e.hidden)
    .slice()
    .sort((a, b) => (Math.abs(a.y - b.y) > rowTolerance ? a.y - b.y : a.x - b.x));
}

/**
 * Canva's "Animate page": every element gets the same entrance, playing automatically with a
 * short stagger when the slide opens. Existing entrances are replaced; other steps are kept.
 */
export function animatePage(effectId: string, staggerMs = 150) {
  const def = getEffect(effectId);
  if (!def || def.type !== 'entrance') return;
  editTimeline((timeline, slide) => {
    const rest = timeline.filter((s) => s.type !== 'entrance');
    const steps = readingOrder(slide).map((el, i) => ({
      ...newStep(el.id, effectId)!,
      trigger: (i === 0 ? 'afterPrev' : 'withPrev') as AnimationStep['trigger'],
      delayMs: i === 0 ? 0 : staggerMs,
    }));
    slide.timeline = [...steps, ...rest];
  });
}

export function clearSlideAnimations() {
  editTimeline((_t, slide) => {
    slide.timeline = [];
  });
}

/** Set the transition into the current slide, or into every slide. */
export function setTransition(patch: Partial<Transition>, allSlides = false, key?: string) {
  const { currentSlideId, update } = useEditor.getState();
  update(
    (d) => {
      for (const s of d.slides) {
        if (!allSlides && s.id !== currentSlideId) continue;
        const next = { ...s.transition, ...patch };
        if (patch.kind && patch.kind !== s.transition.kind) {
          const def = getTransition(patch.kind);
          next.durationMs = patch.durationMs ?? (def.durationMs || 500);
          next.direction = def.directions ? (s.transition.direction ?? def.directions[0]) : undefined;
        }
        s.transition = next;
      }
    },
    { key },
  );
}

export function copyTransitionToAll() {
  const slide = getCurrentSlide(useEditor.getState());
  if (slide) setTransition({ ...slide.transition }, true);
}

/** Auto-advance after `afterMs` (undefined = wait for a click). */
export function setAdvance(afterMs: number | undefined, allSlides = false, key?: string) {
  const { currentSlideId, update } = useEditor.getState();
  update(
    (d) => {
      for (const s of d.slides) {
        if (!allSlides && s.id !== currentSlideId) continue;
        s.advance = afterMs == null ? { onClick: true } : { onClick: true, afterMs };
      }
    },
    { key },
  );
}
