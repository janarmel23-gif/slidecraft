import type { Direction, TransitionKind } from '../model/types';
import { EASE_IN_OUT, EASE_OUT } from './effects';

/**
 * Slide transitions. `direction` is the side the NEW slide comes from.
 * Keyframes animate the two full-slide layers (incoming and outgoing).
 */
export interface TransitionFrames {
  incoming?: Keyframe[];
  outgoing?: Keyframe[];
  /** Draw the old slide above the new one (e.g. Uncover). */
  outgoingOnTop?: boolean;
  easing: string;
}

export interface TransitionDef {
  kind: TransitionKind;
  label: string;
  durationMs: number;
  directions?: Direction[];
  build(dir: Direction): TransitionFrames;
}

const DIRS: Direction[] = ['right', 'left', 'down', 'up'];
const FROM: Record<Direction, [string, string]> = {
  right: ['100%', '0%'],
  left: ['-100%', '0%'],
  down: ['0%', '100%'],
  up: ['0%', '-100%'],
};
const AWAY: Record<Direction, [string, string]> = {
  right: ['-100%', '0%'],
  left: ['100%', '0%'],
  down: ['0%', '-100%'],
  up: ['0%', '100%'],
};
const t = ([x, y]: [string, string]) => `translate(${x}, ${y})`;
const REST = 'translate(0%, 0%)';
const CLIP_FULL = 'inset(0% 0% 0% 0%)';
const CLIP_FROM: Record<Direction, string> = {
  right: 'inset(0% 0% 0% 100%)',
  left: 'inset(0% 100% 0% 0%)',
  down: 'inset(100% 0% 0% 0%)',
  up: 'inset(0% 0% 100% 0%)',
};

function cube(dir: Direction): TransitionFrames {
  const horizontal = dir === 'left' || dir === 'right';
  const sign = dir === 'right' || dir === 'down' ? 1 : -1;
  const axis = horizontal ? 'Y' : 'X';
  const move = horizontal ? 'X' : 'Y';
  const rot = (deg: number) => (horizontal ? deg : -deg);
  const p = 'perspective(2400px)';
  return {
    incoming: [
      {
        transformOrigin: horizontal ? (sign > 0 ? '0% 50%' : '100% 50%') : sign > 0 ? '50% 0%' : '50% 100%',
        transform: `${p} translate${move}(${sign * 100}%) rotate${axis}(${rot(-sign * 90)}deg)`,
      },
      {
        transformOrigin: horizontal ? (sign > 0 ? '0% 50%' : '100% 50%') : sign > 0 ? '50% 0%' : '50% 100%',
        transform: `${p} translate${move}(0%) rotate${axis}(0deg)`,
      },
    ],
    outgoing: [
      {
        transformOrigin: horizontal ? (sign > 0 ? '100% 50%' : '0% 50%') : sign > 0 ? '50% 100%' : '50% 0%',
        transform: `${p} translate${move}(0%) rotate${axis}(0deg)`,
      },
      {
        transformOrigin: horizontal ? (sign > 0 ? '100% 50%' : '0% 50%') : sign > 0 ? '50% 100%' : '50% 0%',
        transform: `${p} translate${move}(${-sign * 100}%) rotate${axis}(${rot(sign * 90)}deg)`,
      },
    ],
    easing: EASE_IN_OUT,
  };
}

export const TRANSITIONS: TransitionDef[] = [
  { kind: 'none', label: 'None', durationMs: 0, build: () => ({ easing: 'linear' }) },
  {
    kind: 'fade', label: 'Fade', durationMs: 700,
    build: () => ({ incoming: [{ opacity: 0 }, { opacity: 1 }], easing: 'ease-in-out' }),
  },
  {
    kind: 'dissolve', label: 'Dissolve', durationMs: 900,
    build: () => ({
      incoming: [{ opacity: 0, filter: 'blur(18px)', transform: 'scale(1.03)' }, { opacity: 1, filter: 'blur(0px)', transform: 'scale(1)' }],
      outgoing: [{ filter: 'blur(0px)' }, { filter: 'blur(10px)' }],
      easing: EASE_OUT,
    }),
  },
  {
    kind: 'push', label: 'Push', durationMs: 800, directions: DIRS,
    build: (d) => ({ incoming: [{ transform: t(FROM[d]) }, { transform: REST }], outgoing: [{ transform: REST }, { transform: t(AWAY[d]) }], easing: EASE_IN_OUT }),
  },
  {
    kind: 'wipe', label: 'Wipe', durationMs: 800, directions: DIRS,
    build: (d) => ({ incoming: [{ clipPath: CLIP_FROM[d] }, { clipPath: CLIP_FULL }], easing: EASE_IN_OUT }),
  },
  {
    kind: 'split', label: 'Split', durationMs: 800,
    build: () => ({ incoming: [{ clipPath: 'inset(0% 50% 0% 50%)' }, { clipPath: CLIP_FULL }], easing: EASE_IN_OUT }),
  },
  {
    kind: 'circle', label: 'Circle', durationMs: 900,
    build: () => ({ incoming: [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }], easing: EASE_IN_OUT }),
  },
  {
    kind: 'zoom', label: 'Zoom', durationMs: 800,
    build: () => ({
      incoming: [{ opacity: 0, transform: 'scale(0.5)' }, { opacity: 1, transform: 'scale(1)' }],
      outgoing: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.25)' }],
      easing: EASE_OUT,
    }),
  },
  {
    kind: 'cover', label: 'Cover', durationMs: 800, directions: DIRS,
    build: (d) => ({ incoming: [{ transform: t(FROM[d]) }, { transform: REST }], outgoing: [{ filter: 'brightness(1)' }, { filter: 'brightness(0.6)' }], easing: EASE_OUT }),
  },
  {
    kind: 'uncover', label: 'Uncover', durationMs: 800, directions: DIRS,
    build: (d) => ({ outgoing: [{ transform: REST }, { transform: t(AWAY[d]) }], outgoingOnTop: true, easing: EASE_IN_OUT }),
  },
  {
    kind: 'flip', label: 'Flip', durationMs: 1000,
    build: () => ({
      incoming: [
        { offset: 0, transform: 'perspective(2000px) rotateY(-90deg)', opacity: 0 },
        { offset: 0.5, transform: 'perspective(2000px) rotateY(-90deg)', opacity: 0 },
        { offset: 0.501, transform: 'perspective(2000px) rotateY(-90deg)', opacity: 1 },
        { offset: 1, transform: 'perspective(2000px) rotateY(0deg)', opacity: 1 },
      ],
      outgoing: [
        { offset: 0, transform: 'perspective(2000px) rotateY(0deg)', opacity: 1 },
        { offset: 0.5, transform: 'perspective(2000px) rotateY(90deg)', opacity: 1 },
        { offset: 0.501, transform: 'perspective(2000px) rotateY(90deg)', opacity: 0 },
        { offset: 1, transform: 'perspective(2000px) rotateY(90deg)', opacity: 0 },
      ],
      easing: 'ease-in-out',
    }),
  },
  { kind: 'cube', label: 'Cube', durationMs: 1000, directions: DIRS, build: cube },
  {
    kind: 'diamond', label: 'Diamond', durationMs: 900,
    build: () => ({
      incoming: [
        { clipPath: 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%)' },
        { clipPath: 'polygon(50% -60%, 160% 50%, 50% 160%, -60% 50%)' },
      ],
      easing: EASE_IN_OUT,
    }),
  },
  {
    kind: 'spin', label: 'Spin', durationMs: 1000,
    build: () => ({
      incoming: [{ opacity: 0, transform: 'rotate(-180deg) scale(0.2)' }, { opacity: 1, transform: 'rotate(0deg) scale(1)' }],
      outgoing: [{ opacity: 1, transform: 'rotate(0deg) scale(1)' }, { opacity: 0, transform: 'rotate(180deg) scale(0.2)' }],
      easing: EASE_IN_OUT,
    }),
  },
  {
    kind: 'swirl', label: 'Swirl', durationMs: 1200,
    build: () => ({
      incoming: [
        { opacity: 0, filter: 'blur(20px)', transform: 'rotate(25deg) scale(1.6)' },
        { opacity: 1, filter: 'blur(0px)', transform: 'rotate(0deg) scale(1)' },
      ],
      outgoing: [{ opacity: 1, transform: 'rotate(0deg) scale(1)' }, { opacity: 0, transform: 'rotate(-25deg) scale(0.6)' }],
      easing: EASE_OUT,
    }),
  },
  {
    kind: 'drop', label: 'Drop', durationMs: 1100,
    build: () => ({
      incoming: [
        { offset: 0, transform: 'translate(0%, -100%)', easing: 'ease-in' },
        { offset: 0.6, transform: 'translate(0%, 0%)', easing: 'ease-out' },
        { offset: 0.78, transform: 'translate(0%, -6%)', easing: 'ease-in' },
        { offset: 0.9, transform: 'translate(0%, 0%)', easing: 'ease-out' },
        { offset: 0.95, transform: 'translate(0%, -1.5%)', easing: 'ease-in' },
        { offset: 1, transform: 'translate(0%, 0%)' },
      ],
      outgoing: [{ filter: 'brightness(1)' }, { filter: 'brightness(0.5)' }],
      easing: 'linear',
    }),
  },
  {
    // Morph moves matching objects (see morph.ts); these frames only cross-fade the rest.
    kind: 'morph', label: 'Morph', durationMs: 1000,
    build: () => ({ outgoing: [{ opacity: 1 }, { opacity: 0 }], easing: EASE_IN_OUT }),
  },
];

const MAP = new Map(TRANSITIONS.map((d) => [d.kind, d]));
export const getTransition = (k: TransitionKind) => MAP.get(k) ?? TRANSITIONS[0];
