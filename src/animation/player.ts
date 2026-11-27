import { buildSchedule, type Schedule, type ScheduledStep } from './schedule';
import { DEFAULT_MOTION_DISTANCE, getEffect, type EffectContext } from './effects';
import type { AnimationStep, Size, Slide, SlideElement } from '../model/types';

const textOf = (el: SlideElement) =>
  'html' in el && el.html ? el.html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim() : '';

export function effectContext(el: SlideElement, step: AnimationStep, size: Size): EffectContext {
  const def = getEffect(step.effect);
  return {
    w: el.w,
    h: el.h,
    slideW: size.w,
    slideH: size.h,
    rotation: el.rotation,
    direction: step.direction ?? def?.defaultDirection ?? 'left',
    distance: step.distance ?? DEFAULT_MOTION_DISTANCE,
    textLength: textOf(el).length,
  };
}

/** Find an element's animation layer inside a rendered slide (`.sc-slide > .sc-el > .sc-anim`). */
export function animLayer(root: HTMLElement, elementId: string): HTMLElement | null {
  return root.querySelector<HTMLElement>(
    `:scope > .sc-el[data-id="${CSS.escape(elementId)}"] > .sc-anim`,
  );
}

/**
 * Plays one slide's timeline on rendered DOM. Each element has a `.sc-anim` wrapper that
 * is free to animate (the outer node keeps position/rotation for the editor's handles).
 *
 * Elements whose first animation is an entrance start hidden with an inline `opacity: 0`;
 * every animation uses `fill: 'forwards'`, so an entrance overrides that once it runs and
 * later steps stack on top in creation order, just like PowerPoint's timeline.
 */
export class SlidePlayer {
  readonly schedule: Schedule;
  /** Elements hidden until their entrance plays. */
  readonly initiallyHidden = new Set<string>();
  private nextGroup = 0;
  private created: Animation[] = [];
  private running: Animation[] = [];
  private touched = new Set<HTMLElement>();

  constructor(
    private root: HTMLElement,
    private slide: Slide,
    private size: Size,
  ) {
    this.schedule = buildSchedule(slide.timeline ?? []);
  }

  /** Hide entrance elements. Call before the slide is painted. */
  prepare() {
    const seen = new Set<string>();
    for (const step of this.slide.timeline ?? []) {
      if (seen.has(step.elementId)) continue;
      seen.add(step.elementId);
      if (step.type !== 'entrance') continue;
      const layer = animLayer(this.root, step.elementId);
      if (!layer) continue;
      layer.style.opacity = '0';
      this.touched.add(layer);
      this.initiallyHidden.add(step.elementId);
    }
    return this;
  }

  get hasNext() {
    return this.nextGroup < this.schedule.groups.length;
  }
  get isPlaying() {
    return this.running.some((a) => a.playState === 'running');
  }
  /** Whether the next group plays by itself (only true for the first group). */
  get nextIsAuto() {
    return this.nextGroup === 0 && this.schedule.autoStart;
  }

  /** Play the next click group. Resolves when every animation in it has finished. */
  async playNext(): Promise<void> {
    if (!this.hasNext) return;
    const group = this.schedule.groups[this.nextGroup++];
    this.running = group.map((s) => this.start(s)).filter((a): a is Animation => !!a);
    await Promise.all(this.running.map((a) => a.finished.catch(() => undefined)));
  }

  /** Jump the animations that are currently playing to their end. */
  finishCurrent() {
    for (const a of this.running) a.finish();
  }

  /** Jump to the slide's final state (used when stepping back onto a slide). */
  finishAll() {
    this.finishCurrent();
    while (this.hasNext) {
      const group = this.schedule.groups[this.nextGroup++];
      for (const s of group) this.start(s)?.finish();
    }
    this.running = [];
  }

  /** Remove every animation and inline style this player added (editor previews). */
  reset() {
    for (const a of this.created) a.cancel();
    for (const l of this.touched) l.style.opacity = '';
    this.created = [];
    this.running = [];
    this.nextGroup = 0;
  }

  private start(s: ScheduledStep): Animation | null {
    const el = this.slide.elements.find((e) => e.id === s.step.elementId);
    const def = getEffect(s.step.effect);
    const layer = animLayer(this.root, s.step.elementId);
    if (!el || !def || !layer || typeof layer.animate !== 'function') return null;
    const { keyframes, easing } = def.build(effectContext(el, s.step, this.size));
    const anim = layer.animate(keyframes, {
      duration: Math.max(1, s.step.durationMs),
      delay: s.start,
      easing,
      fill: 'forwards',
    });
    this.created.push(anim);
    return anim;
  }
}

/** Duration helper for UI: when the whole slide's animations are done, in ms. */
export function totalDuration(schedule: Schedule): number {
  return schedule.groups.reduce((sum, g) => sum + g.reduce((m, s) => Math.max(m, s.end), 0), 0);
}
