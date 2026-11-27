import type { AnimationStep } from '../model/types';

export interface ScheduledStep {
  step: AnimationStep;
  /** Milliseconds from the start of its click group. */
  start: number;
  end: number;
}

export interface Schedule {
  /** Click groups in order. Each starts on a click, except an auto group at index 0. */
  groups: ScheduledStep[][];
  /** True when groups[0] plays by itself as soon as the slide appears. */
  autoStart: boolean;
}

/**
 * Turn a slide timeline into click groups with start times, using PowerPoint's rules:
 * - "On click" starts a new group.
 * - "With previous" starts together with the previous step (plus its delay).
 * - "After previous" starts when the previous step ends (plus its delay).
 * Steps before the first "On click" form an automatic group that plays when the slide opens.
 */
export function buildSchedule(timeline: readonly AnimationStep[]): Schedule {
  const groups: ScheduledStep[][] = [];
  let group: ScheduledStep[] | null = null;
  let autoStart = false;

  for (const step of timeline) {
    if (step.trigger === 'onClick' || !group) {
      group = [];
      groups.push(group);
      if (groups.length === 1 && step.trigger !== 'onClick') autoStart = true;
    }
    const prev = group[group.length - 1];
    const delay = Math.max(0, step.delayMs);
    let start: number;
    if (!prev) start = delay;
    else if (step.trigger === 'withPrev') start = prev.start + delay;
    else start = prev.end + delay; // afterPrev
    group.push({ step, start, end: start + Math.max(0, step.durationMs) });
  }
  return { groups, autoStart };
}

/** Total length of a click group in milliseconds. */
export const groupDuration = (g: readonly ScheduledStep[]) =>
  g.reduce((m, s) => Math.max(m, s.end), 0);

/** 1-based number shown on the canvas and in the Animation Pane (0 = plays automatically). */
export function clickNumbers(timeline: readonly AnimationStep[]): Map<string, number> {
  const { groups, autoStart } = buildSchedule(timeline);
  const out = new Map<string, number>();
  groups.forEach((g, i) => g.forEach((s) => out.set(s.step.id, autoStart ? i : i + 1)));
  return out;
}
