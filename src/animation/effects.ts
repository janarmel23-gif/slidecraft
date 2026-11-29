import type { AnimationType, Direction } from '../model/types';
import { WRITING_EFFECTS, type CustomArgs, type CustomRun } from './writing';

/**
 * Element animation catalog: Canva-style names plus PowerPoint classics.
 * Each effect builds Web Animations API keyframes for one element's animation layer.
 * Entrances end fully visible at rest; exits end hidden; emphasis returns to rest.
 */

export interface EffectContext {
  w: number; // element size in slide px
  h: number;
  slideW: number;
  slideH: number;
  rotation: number; // element rotation, so directional moves follow the screen, not the element
  direction: Direction;
  distance: number; // motion paths
  textLength: number; // typewriter
}

export type BurstKind = 'confetti' | 'sparkle' | 'hearts' | 'stars' | 'fireworks';

export interface EffectDef {
  id: string;
  label: string;
  type: AnimationType;
  durationMs: number;
  directions?: Direction[];
  defaultDirection?: Direction;
  /** Particles that fly out of the element when it plays (see particles.ts). */
  burst?: BurstKind;
  /** Shown with a ✨ badge in the picker. */
  wow?: boolean;
  /** Writing effects get their own tab in the Animate panel. */
  group?: 'writing';
  /**
   * Effects that animate pieces inside the element (letters, words, strokes). Returns null when
   * the element has nothing suitable, in which case `build` keyframes are used instead.
   */
  custom?: (args: CustomArgs) => CustomRun | null;
  build(ctx: EffectContext): { keyframes: Keyframe[]; easing: string };
}

export const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const EASE_IN = 'cubic-bezier(0.64, 0, 0.78, 0)';
export const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
const BACK_OUT = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
const BACK_IN = 'cubic-bezier(0.36, 0, 0.66, -0.56)';

const ALL_DIRS: Direction[] = ['left', 'right', 'up', 'down'];
const VEC: Record<Direction, [number, number]> = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
};

/** translate() in screen space, compensating for the element's own rotation. */
function tr(x: number, y: number, ctx: EffectContext, extra = ''): string {
  const r = (-ctx.rotation * Math.PI) / 180;
  const rx = x * Math.cos(r) - y * Math.sin(r);
  const ry = x * Math.sin(r) + y * Math.cos(r);
  return `translate(${rx.toFixed(1)}px, ${ry.toFixed(1)}px)${extra ? ' ' + extra : ''}`;
}
const REST = 'translate(0px, 0px)';
const offset = (d: Direction, dist: number, ctx: EffectContext) => tr(VEC[d][0] * dist, VEC[d][1] * dist, ctx);

const CLIP_FULL = 'inset(0% 0% 0% 0%)';
/** Clip that hides everything, collapsed towards the side the reveal starts from. */
const CLIP_FROM: Record<Direction, string> = {
  left: 'inset(0% 100% 0% 0%)',
  right: 'inset(0% 0% 0% 100%)',
  up: 'inset(0% 0% 100% 0%)',
  down: 'inset(100% 0% 0% 0%)',
};
/** Clip that hides everything, wiping away towards a side. */
const CLIP_TO: Record<Direction, string> = {
  right: 'inset(0% 0% 0% 100%)',
  left: 'inset(0% 100% 0% 0%)',
  up: 'inset(0% 0% 100% 0%)',
  down: 'inset(100% 0% 0% 0%)',
};

const small = (ctx: EffectContext) => Math.min(160, Math.max(40, Math.max(ctx.w, ctx.h) * 0.35));
const far = (ctx: EffectContext) => Math.max(ctx.slideW, ctx.slideH) * 1.1;

/** Mirror an entrance into an exit: reverse the frames and swap the easing. */
const reverse = (kf: Keyframe[]) =>
  kf
    .slice()
    .reverse()
    .map((k) => ({ ...k, offset: k.offset != null ? 1 - (k.offset as number) : undefined }));

// ---------------------------------------------------------------- Entrances
const entrances: EffectDef[] = [
  {
    id: 'fade', label: 'Fade', type: 'entrance', durationMs: 700,
    build: () => ({ keyframes: [{ opacity: 0 }, { opacity: 1 }], easing: EASE_OUT }),
  },
  {
    id: 'rise', label: 'Rise', type: 'entrance', durationMs: 800,
    build: (c) => ({ keyframes: [{ opacity: 0, transform: tr(0, small(c), c) }, { opacity: 1, transform: REST }], easing: EASE_OUT }),
  },
  {
    id: 'pan', label: 'Pan', type: 'entrance', durationMs: 900, directions: ALL_DIRS, defaultDirection: 'left',
    build: (c) => ({ keyframes: [{ opacity: 0, transform: offset(c.direction, small(c) * 1.4, c) }, { opacity: 1, transform: REST }], easing: EASE_OUT }),
  },
  {
    id: 'fly', label: 'Fly in', type: 'entrance', durationMs: 800, directions: ALL_DIRS, defaultDirection: 'left',
    build: (c) => ({ keyframes: [{ transform: offset(c.direction, far(c), c) }, { transform: REST }], easing: EASE_OUT }),
  },
  {
    id: 'pop', label: 'Pop', type: 'entrance', durationMs: 600,
    build: () => ({ keyframes: [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'scale(1)' }], easing: BACK_OUT }),
  },
  {
    id: 'zoom', label: 'Zoom', type: 'entrance', durationMs: 700,
    build: () => ({ keyframes: [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1)' }], easing: EASE_OUT }),
  },
  {
    id: 'wipe', label: 'Wipe', type: 'entrance', durationMs: 900, directions: ALL_DIRS, defaultDirection: 'left',
    build: (c) => ({ keyframes: [{ clipPath: CLIP_FROM[c.direction] }, { clipPath: CLIP_FULL }], easing: EASE_IN_OUT }),
  },
  {
    id: 'blur', label: 'Blur', type: 'entrance', durationMs: 900,
    build: () => ({ keyframes: [{ opacity: 0, filter: 'blur(24px)' }, { opacity: 1, filter: 'blur(0px)' }], easing: EASE_OUT }),
  },
  {
    id: 'drift', label: 'Drift', type: 'entrance', durationMs: 1800, directions: ALL_DIRS, defaultDirection: 'left',
    build: (c) => ({ keyframes: [{ opacity: 0, transform: offset(c.direction, small(c) * 0.6, c) }, { opacity: 1, transform: REST }], easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }),
  },
  {
    id: 'baseline', label: 'Baseline', type: 'entrance', durationMs: 900,
    build: (c) => ({
      keyframes: [
        { transform: tr(0, c.h * 0.7, c), clipPath: 'inset(-20% -20% 100% -20%)' },
        { transform: REST, clipPath: 'inset(-20% -20% -20% -20%)' },
      ],
      easing: EASE_OUT,
    }),
  },
  {
    id: 'typewriter', label: 'Typewriter', type: 'entrance', durationMs: 1600,
    build: (c) => ({
      keyframes: [{ clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: CLIP_FULL }],
      easing: `steps(${Math.min(60, Math.max(8, c.textLength))}, end)`,
    }),
  },
  {
    id: 'tumble', label: 'Tumble', type: 'entrance', durationMs: 1000,
    build: () => ({ keyframes: [{ opacity: 0, transform: 'rotate(-120deg) scale(0.3)' }, { opacity: 1, transform: 'rotate(0deg) scale(1)' }], easing: BACK_OUT }),
  },
  {
    id: 'bounce', label: 'Bounce', type: 'entrance', durationMs: 1200,
    build: (c) => {
      const h = Math.max(120, c.h);
      return {
        keyframes: [
          { offset: 0, opacity: 0, transform: tr(0, -h, c), easing: 'ease-in' },
          { offset: 0.5, opacity: 1, transform: REST, easing: 'ease-out' },
          { offset: 0.68, opacity: 1, transform: tr(0, -h * 0.22, c), easing: 'ease-in' },
          { offset: 0.84, opacity: 1, transform: REST, easing: 'ease-out' },
          { offset: 0.92, opacity: 1, transform: tr(0, -h * 0.06, c), easing: 'ease-in' },
          { offset: 1, opacity: 1, transform: REST },
        ],
        easing: 'linear',
      };
    },
  },
  {
    id: 'flip', label: 'Flip', type: 'entrance', durationMs: 900,
    build: () => ({ keyframes: [{ opacity: 0, transform: 'perspective(900px) rotateY(90deg)' }, { opacity: 1, transform: 'perspective(900px) rotateY(0deg)' }], easing: EASE_OUT }),
  },
  {
    id: 'stomp', label: 'Stomp', type: 'entrance', durationMs: 700,
    build: () => ({
      keyframes: [
        { offset: 0, opacity: 0, transform: 'scale(2.4)' },
        { offset: 0.65, opacity: 1, transform: 'scale(0.94)' },
        { offset: 1, opacity: 1, transform: 'scale(1)' },
      ],
      easing: EASE_IN,
    }),
  },
  {
    id: 'neon', label: 'Neon', type: 'entrance', durationMs: 1100,
    build: () => ({
      keyframes: [
        { offset: 0, opacity: 0 },
        { offset: 0.1, opacity: 1 },
        { offset: 0.2, opacity: 0.15 },
        { offset: 0.32, opacity: 1 },
        { offset: 0.42, opacity: 0.35 },
        { offset: 0.6, opacity: 1 },
        { offset: 1, opacity: 1 },
      ],
      easing: 'linear',
    }),
  },
];

// ---------------------------------------------------------------- Emphasis
const emphasis: EffectDef[] = [
  {
    id: 'pulse', label: 'Pulse', type: 'emphasis', durationMs: 700,
    build: () => ({ keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], easing: EASE_IN_OUT }),
  },
  {
    id: 'breathe', label: 'Breathe', type: 'emphasis', durationMs: 2600,
    build: () => ({ keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], easing: EASE_IN_OUT }),
  },
  {
    id: 'wiggle', label: 'Wiggle', type: 'emphasis', durationMs: 900,
    build: () => ({ keyframes: ['0deg', '-7deg', '7deg', '-5deg', '5deg', '-2deg', '0deg'].map((r) => ({ transform: `rotate(${r})` })), easing: 'ease-in-out' }),
  },
  {
    id: 'shake', label: 'Shake', type: 'emphasis', durationMs: 700,
    build: (c) => ({ keyframes: [0, -14, 14, -10, 10, -4, 0].map((x) => ({ transform: tr(x, 0, c) })), easing: 'ease-in-out' }),
  },
  {
    id: 'spin', label: 'Spin', type: 'emphasis', durationMs: 1100,
    build: () => ({ keyframes: [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], easing: EASE_IN_OUT }),
  },
  {
    id: 'flash', label: 'Flash', type: 'emphasis', durationMs: 900,
    build: () => ({ keyframes: [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }, { opacity: 0 }, { opacity: 1 }], easing: 'linear' }),
  },
  {
    id: 'heartbeat', label: 'Heartbeat', type: 'emphasis', durationMs: 1100,
    build: () => ({
      keyframes: [
        { offset: 0, transform: 'scale(1)' },
        { offset: 0.14, transform: 'scale(1.18)' },
        { offset: 0.28, transform: 'scale(1)' },
        { offset: 0.42, transform: 'scale(1.18)' },
        { offset: 0.7, transform: 'scale(1)' },
        { offset: 1, transform: 'scale(1)' },
      ],
      easing: 'ease-in-out',
    }),
  },
  {
    id: 'jelly', label: 'Jelly', type: 'emphasis', durationMs: 900,
    build: () => ({
      keyframes: [
        { transform: 'scale(1, 1)' },
        { transform: 'scale(1.25, 0.75)' },
        { transform: 'scale(0.75, 1.25)' },
        { transform: 'scale(1.15, 0.85)' },
        { transform: 'scale(0.95, 1.05)' },
        { transform: 'scale(1, 1)' },
      ],
      easing: 'ease-in-out',
    }),
  },
  {
    id: 'tada', label: 'Tada', type: 'emphasis', durationMs: 1000,
    build: () => ({
      keyframes: [
        { transform: 'scale(1) rotate(0deg)' },
        { transform: 'scale(0.9) rotate(-3deg)' },
        { transform: 'scale(1.1) rotate(3deg)' },
        { transform: 'scale(1.1) rotate(-3deg)' },
        { transform: 'scale(1.1) rotate(3deg)' },
        { transform: 'scale(1) rotate(0deg)' },
      ],
      easing: 'ease-in-out',
    }),
  },
  {
    id: 'hop', label: 'Hop', type: 'emphasis', durationMs: 900,
    build: (c) => {
      const h = Math.min(120, c.h * 0.3 + 20);
      return { keyframes: [0, -h, 0, -h * 0.35, 0].map((y) => ({ transform: tr(0, y, c) })), easing: 'ease-in-out' };
    },
  },
  {
    id: 'glow', label: 'Glow', type: 'emphasis', durationMs: 1400,
    build: () => ({
      keyframes: [
        { filter: 'drop-shadow(0 0 0px rgba(250, 204, 21, 0))' },
        { filter: 'drop-shadow(0 0 28px rgba(250, 204, 21, 0.95))' },
        { filter: 'drop-shadow(0 0 0px rgba(250, 204, 21, 0))' },
      ],
      easing: EASE_IN_OUT,
    }),
  },
  {
    id: 'grow', label: 'Grow / shrink', type: 'emphasis', durationMs: 1200,
    build: () => ({ keyframes: [{ transform: 'scale(1)', offset: 0 }, { transform: 'scale(1.3)', offset: 0.4 }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'scale(1)', offset: 1 }], easing: EASE_IN_OUT }),
  },
];

// ---------------------------------------------------------------- Exits
function exitFrom(id: string, label: string, entranceId: string, durationMs: number, directional = false): EffectDef {
  return {
    id, label, type: 'exit', durationMs,
    ...(directional ? { directions: ALL_DIRS, defaultDirection: 'right' as Direction } : {}),
    build: (c) => {
      // An exit "towards right" is the mirror of an entrance "from right".
      // Looked up lazily: some entrances are declared further down this file.
      const ent = getEffect(entranceId)!;
      const { keyframes } = ent.build(c);
      return { keyframes: reverse(keyframes), easing: EASE_IN };
    },
  };
}

const exits: EffectDef[] = [
  exitFrom('fadeOut', 'Fade out', 'fade', 600),
  {
    id: 'sink', label: 'Sink', type: 'exit', durationMs: 700,
    build: (c) => ({ keyframes: [{ opacity: 1, transform: REST }, { opacity: 0, transform: tr(0, small(c), c) }], easing: EASE_IN }),
  },
  exitFrom('panOut', 'Pan out', 'pan', 800, true),
  exitFrom('flyOut', 'Fly out', 'fly', 700, true),
  {
    id: 'shrink', label: 'Shrink', type: 'exit', durationMs: 600,
    build: () => ({ keyframes: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.3)' }], easing: BACK_IN }),
  },
  {
    id: 'zoomOut', label: 'Zoom out', type: 'exit', durationMs: 600,
    build: () => ({ keyframes: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.5)' }], easing: EASE_IN }),
  },
  {
    id: 'wipeOut', label: 'Wipe out', type: 'exit', durationMs: 800, directions: ALL_DIRS, defaultDirection: 'right',
    build: (c) => ({ keyframes: [{ clipPath: CLIP_FULL }, { clipPath: CLIP_TO[c.direction] }], easing: EASE_IN_OUT }),
  },
  exitFrom('blurOut', 'Blur out', 'blur', 700),
  exitFrom('tumbleOut', 'Tumble out', 'tumble', 800),
  exitFrom('flipOut', 'Flip out', 'flip', 700),
];

// ---------------------------------------------------------------- Motion paths
/** Paths in a unit box starting at (0,0), heading right. Scaled by distance, turned by direction. */
export const MOTION_PATHS: Record<string, string> = {
  line: 'M0 0 L1 0',
  arc: 'M0 0 Q0.5 -0.7 1 0',
  wave: 'M0 0 C0.125 -0.35 0.375 -0.35 0.5 0 C0.625 0.35 0.875 0.35 1 0',
  zigzag: 'M0 0 L0.2 -0.25 L0.4 0 L0.6 -0.25 L0.8 0 L1 -0.25',
  bounceArc: 'M0 0 Q0.17 -0.55 0.34 0 Q0.5 -0.35 0.67 0 Q0.84 -0.18 1 0',
  loop: 'M0 0 C0.55 0 0.62 -0.45 0.42 -0.45 C0.22 -0.45 0.3 0 0.75 0 L1 0',
  circle: 'M0 0 A0.25 0.25 0 1 0 0.5 0 A0.25 0.25 0 1 0 0 0',
  spiral: 'M0 0 C0 -0.3 0.4 -0.3 0.4 0 C0.4 0.2 0.15 0.2 0.15 0.05',
};

const ROTATE_FOR_DIR: Record<Direction, number> = { right: 0, down: 90, left: 180, up: -90 };
let samplerPath: SVGPathElement | null = null;

/** Sample an SVG path into translate() keyframes (works in every browser, unlike offset-path). */
function pathKeyframes(d: string, c: EffectContext): Keyframe[] {
  const points: [number, number][] = [];
  const steps = 48;
  if (typeof document !== 'undefined' && 'createElementNS' in document) {
    if (!samplerPath) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      svg.style.position = 'absolute';
      svg.style.visibility = 'hidden';
      samplerPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      svg.appendChild(samplerPath);
      document.body.appendChild(svg);
    }
    samplerPath.setAttribute('d', d);
    const len = typeof samplerPath.getTotalLength === 'function' ? samplerPath.getTotalLength() : 0;
    if (len > 0) {
      for (let i = 0; i <= steps; i++) {
        const p = samplerPath.getPointAtLength((len * i) / steps);
        points.push([p.x, p.y]);
      }
    }
  }
  if (points.length === 0) points.push([0, 0], [1, 0]); // non-DOM fallback (tests)
  const a = (ROTATE_FOR_DIR[c.direction] * Math.PI) / 180;
  return points.map(([x, y], i) => {
    const sx = x * c.distance;
    const sy = y * c.distance;
    return {
      offset: i / (points.length - 1),
      transform: tr(sx * Math.cos(a) - sy * Math.sin(a), sx * Math.sin(a) + sy * Math.cos(a), c),
    };
  });
}

const motion: EffectDef[] = (
  [
    ['line', 'Line'],
    ['arc', 'Arc'],
    ['wave', 'Wave'],
    ['zigzag', 'Zigzag'],
    ['bounceArc', 'Bounce'],
    ['loop', 'Loop'],
    ['circle', 'Circle'],
    ['spiral', 'Spiral'],
  ] as const
).map(([id, label]) => ({
  id,
  label,
  type: 'motionPath' as const,
  durationMs: id === 'circle' || id === 'loop' || id === 'spiral' ? 2000 : 1500,
  directions: ALL_DIRS,
  defaultDirection: 'right' as Direction,
  build: (c: EffectContext) => ({ keyframes: pathKeyframes(MOTION_PATHS[id], c), easing: EASE_IN_OUT }),
}));

// ---------------------------------------------------------------- Wow effects (for the classroom)
const wowEntrances: EffectDef[] = [
  {
    id: 'spiralIn', label: 'Spiral', type: 'entrance', durationMs: 1100, wow: true,
    build: () => ({ keyframes: [{ opacity: 0, transform: 'rotate(-540deg) scale(0)' }, { opacity: 1, transform: 'rotate(0deg) scale(1)' }], easing: EASE_OUT }),
  },
  {
    id: 'swing', label: 'Swing', type: 'entrance', durationMs: 1200, wow: true,
    build: () => ({
      keyframes: [
        { offset: 0, opacity: 0, transformOrigin: '50% 0%', transform: 'perspective(800px) rotateX(-100deg)' },
        { offset: 0.5, opacity: 1, transformOrigin: '50% 0%', transform: 'perspective(800px) rotateX(25deg)' },
        { offset: 0.75, opacity: 1, transformOrigin: '50% 0%', transform: 'perspective(800px) rotateX(-10deg)' },
        { offset: 1, opacity: 1, transformOrigin: '50% 0%', transform: 'perspective(800px) rotateX(0deg)' },
      ],
      easing: 'ease-out',
    }),
  },
  {
    id: 'rollIn', label: 'Roll in', type: 'entrance', durationMs: 1000, wow: true,
    build: (c) => ({ keyframes: [{ opacity: 0, transform: tr(-Math.max(c.w, 200), 0, c, 'rotate(-120deg)') }, { opacity: 1, transform: tr(0, 0, c, 'rotate(0deg)') }], easing: EASE_OUT }),
  },
  {
    id: 'elastic', label: 'Elastic', type: 'entrance', durationMs: 1100, wow: true,
    build: () => ({
      keyframes: [
        { offset: 0, opacity: 0, transform: 'scale(0, 0)' },
        { offset: 0.3, opacity: 1, transform: 'scale(1.25, 0.75)' },
        { offset: 0.45, transform: 'scale(0.8, 1.2)' },
        { offset: 0.6, transform: 'scale(1.12, 0.9)' },
        { offset: 0.75, transform: 'scale(0.96, 1.04)' },
        { offset: 1, opacity: 1, transform: 'scale(1, 1)' },
      ],
      easing: 'ease-out',
    }),
  },
  {
    id: 'glitch', label: 'Glitch', type: 'entrance', durationMs: 900, wow: true,
    build: (c) => {
      const j = Math.max(6, c.w * 0.03);
      return {
        keyframes: [
          { offset: 0, opacity: 0, clipPath: 'inset(40% 0% 50% 0%)', transform: tr(-j, 0, c) },
          { offset: 0.15, opacity: 1, clipPath: 'inset(10% 0% 70% 0%)', transform: tr(j, 0, c) },
          { offset: 0.3, clipPath: 'inset(70% 0% 5% 0%)', transform: tr(-j * 0.6, 0, c) },
          { offset: 0.45, clipPath: 'inset(25% 0% 45% 0%)', transform: tr(j * 0.8, 0, c) },
          { offset: 0.6, clipPath: 'inset(0% 0% 20% 0%)', transform: tr(-j * 0.3, 0, c) },
          { offset: 0.8, clipPath: 'inset(0% 0% 0% 0%)', transform: tr(j * 0.2, 0, c) },
          { offset: 1, opacity: 1, clipPath: 'inset(0% 0% 0% 0%)', transform: REST },
        ],
        easing: 'steps(1, end)',
      };
    },
  },
  {
    id: 'lightSpeed', label: 'Light speed', type: 'entrance', durationMs: 800, wow: true,
    build: (c) => ({
      keyframes: [
        { offset: 0, opacity: 0, transform: tr(c.slideW * 0.6, 0, c, 'skewX(-30deg)') },
        { offset: 0.6, opacity: 1, transform: tr(0, 0, c, 'skewX(20deg)') },
        { offset: 0.8, transform: tr(0, 0, c, 'skewX(-5deg)') },
        { offset: 1, opacity: 1, transform: tr(0, 0, c, 'skewX(0deg)') },
      ],
      easing: 'ease-out',
    }),
  },
  {
    id: 'jackInBox', label: 'Jack-in-box', type: 'entrance', durationMs: 1000, wow: true,
    build: () => ({
      keyframes: [
        { offset: 0, opacity: 0, transformOrigin: '50% 100%', transform: 'scale(0.1) rotate(30deg)' },
        { offset: 0.5, transformOrigin: '50% 100%', transform: 'rotate(-10deg)' },
        { offset: 0.7, transformOrigin: '50% 100%', transform: 'rotate(3deg)' },
        { offset: 1, opacity: 1, transformOrigin: '50% 100%', transform: 'scale(1) rotate(0deg)' },
      ],
      easing: 'ease-out',
    }),
  },
  {
    id: 'unfold', label: 'Unfold', type: 'entrance', durationMs: 900, wow: true,
    build: () => ({
      keyframes: [
        { opacity: 0, transformOrigin: '50% 0%', transform: 'scaleY(0)' },
        { opacity: 1, transformOrigin: '50% 0%', transform: 'scaleY(1)' },
      ],
      easing: BACK_OUT,
    }),
  },
  {
    id: 'confettiIn', label: 'Confetti pop', type: 'entrance', durationMs: 900, wow: true, burst: 'confetti',
    build: () => ({ keyframes: [{ opacity: 0, transform: 'scale(0.3)' }, { opacity: 1, transform: 'scale(1)' }], easing: BACK_OUT }),
  },
];

const wowEmphasis: EffectDef[] = [
  {
    id: 'confetti', label: 'Confetti', type: 'emphasis', durationMs: 1400, wow: true, burst: 'confetti',
    build: () => ({ keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: 0.2 }, { transform: 'scale(1)' }], easing: EASE_OUT }),
  },
  {
    id: 'sparkle', label: 'Sparkle', type: 'emphasis', durationMs: 1400, wow: true, burst: 'sparkle',
    build: () => ({ keyframes: [{ filter: 'brightness(1)' }, { filter: 'brightness(1.6)', offset: 0.25 }, { filter: 'brightness(1)' }], easing: EASE_OUT }),
  },
  {
    id: 'hearts', label: 'Hearts', type: 'emphasis', durationMs: 1600, wow: true, burst: 'hearts',
    build: () => ({ keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.08)', offset: 0.3 }, { transform: 'scale(1)' }], easing: EASE_OUT }),
  },
  {
    id: 'starBurst', label: 'Gold stars', type: 'emphasis', durationMs: 1500, wow: true, burst: 'stars',
    build: () => ({ keyframes: [{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(-6deg) scale(1.15)', offset: 0.3 }, { transform: 'rotate(0deg) scale(1)' }], easing: EASE_OUT }),
  },
  {
    id: 'fireworks', label: 'Fireworks', type: 'emphasis', durationMs: 1800, wow: true, burst: 'fireworks',
    build: () => ({ keyframes: [{ filter: 'brightness(1)' }, { filter: 'brightness(1.4)', offset: 0.15 }, { filter: 'brightness(1)' }], easing: EASE_OUT }),
  },
  {
    id: 'rainbow', label: 'Rainbow', type: 'emphasis', durationMs: 2000, wow: true,
    build: () => ({ keyframes: [{ filter: 'hue-rotate(0deg) saturate(1)' }, { filter: 'hue-rotate(180deg) saturate(1.6)' }, { filter: 'hue-rotate(360deg) saturate(1)' }], easing: 'linear' }),
  },
  {
    id: 'float', label: 'Float', type: 'emphasis', durationMs: 2400, wow: true,
    build: (c) => ({ keyframes: [0, -18, 0, -18, 0].map((y) => ({ transform: tr(0, y, c) })), easing: 'ease-in-out' }),
  },
  {
    id: 'rubberBand', label: 'Rubber band', type: 'emphasis', durationMs: 1000, wow: true,
    build: () => ({
      keyframes: [
        { offset: 0, transform: 'scale(1, 1)' },
        { offset: 0.3, transform: 'scale(1.25, 0.75)' },
        { offset: 0.4, transform: 'scale(0.75, 1.25)' },
        { offset: 0.5, transform: 'scale(1.15, 0.85)' },
        { offset: 0.65, transform: 'scale(0.95, 1.05)' },
        { offset: 0.75, transform: 'scale(1.05, 0.95)' },
        { offset: 1, transform: 'scale(1, 1)' },
      ],
      easing: 'ease-in-out',
    }),
  },
  {
    id: 'pendulum', label: 'Pendulum', type: 'emphasis', durationMs: 1400, wow: true,
    build: () => ({
      keyframes: ['0deg', '15deg', '-10deg', '5deg', '-5deg', '0deg'].map((r) => ({ transformOrigin: '50% 0%', transform: `rotate(${r})` })),
      easing: 'ease-in-out',
    }),
  },
  {
    id: 'jello', label: 'Jello', type: 'emphasis', durationMs: 1000, wow: true,
    build: () => ({
      keyframes: ['0deg', '-12.5deg', '6.25deg', '-3.1deg', '1.6deg', '-0.8deg', '0deg'].map((d) => ({ transform: `skew(${d}, ${d})` })),
      easing: 'ease-in-out',
    }),
  },
];

const wowExits: EffectDef[] = [
  exitFrom('spiralOut', 'Spiral out', 'spiralIn', 900),
  exitFrom('rollOut', 'Roll out', 'rollIn', 900),
  exitFrom('lightSpeedOut', 'Light speed out', 'lightSpeed', 700),
  {
    id: 'hinge', label: 'Hinge', type: 'exit', durationMs: 1800, wow: true,
    build: (c) => ({
      keyframes: [
        { offset: 0, transformOrigin: '0% 0%', transform: tr(0, 0, c, 'rotate(0deg)'), opacity: 1, easing: 'ease-in-out' },
        { offset: 0.2, transformOrigin: '0% 0%', transform: tr(0, 0, c, 'rotate(80deg)'), easing: 'ease-in-out' },
        { offset: 0.4, transformOrigin: '0% 0%', transform: tr(0, 0, c, 'rotate(60deg)'), easing: 'ease-in-out' },
        { offset: 0.6, transformOrigin: '0% 0%', transform: tr(0, 0, c, 'rotate(80deg)'), opacity: 1, easing: 'ease-in-out' },
        { offset: 1, transformOrigin: '0% 0%', transform: tr(0, c.slideH, c, 'rotate(70deg)'), opacity: 0 },
      ],
      easing: 'linear',
    }),
  },
  {
    id: 'dropOut', label: 'Drop', type: 'exit', durationMs: 900, wow: true,
    build: (c) => ({ keyframes: [{ opacity: 1, transform: tr(0, 0, c, 'rotate(0deg)') }, { opacity: 0, transform: tr(0, c.slideH * 0.7, c, 'rotate(25deg)') }], easing: EASE_IN }),
  },
  {
    id: 'poofOut', label: 'Poof', type: 'exit', durationMs: 700, wow: true, burst: 'sparkle',
    build: () => ({ keyframes: [{ opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }, { opacity: 0, transform: 'scale(1.4)', filter: 'blur(12px)' }], easing: EASE_OUT }),
  },
];

export const EFFECTS: EffectDef[] = [
  ...entrances,
  ...wowEntrances,
  ...emphasis,
  ...wowEmphasis,
  ...exits,
  ...wowExits,
  ...motion,
  ...WRITING_EFFECTS,
];
const EFFECT_MAP = new Map(EFFECTS.map((e) => [e.id, e]));

export const getEffect = (id: string): EffectDef | undefined => EFFECT_MAP.get(id);
export const effectsOfType = (t: AnimationType) => EFFECTS.filter((e) => e.type === t && e.group !== 'writing');
export const writingEffects = () => EFFECTS.filter((e) => e.group === 'writing');

export const TYPE_LABELS: Record<AnimationType, string> = {
  entrance: 'Enter',
  emphasis: 'Emphasis',
  exit: 'Exit',
  motionPath: 'Motion path',
};

export const DEFAULT_MOTION_DISTANCE = 400;
