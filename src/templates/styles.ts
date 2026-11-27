import type { Background, ShapeKind, SlideElement, Theme, TransitionKind } from '../model/types';
import { uid } from '../model/factories';

/** Decorative motifs a style can scatter on its slides. */
export type DecorKind =
  | 'sidebar'
  | 'topbar'
  | 'blobs'
  | 'band'
  | 'ring'
  | 'triangles'
  | 'frame'
  | 'halfCircle'
  | 'stripe'
  | 'dots'
  | 'arcs';

/** A complete look: palette, fonts, backgrounds, decorations and default motion. */
export interface DesignStyle {
  id: string;
  name: string;
  theme: Theme;
  coverBg: Background;
  contentBg: Background;
  sectionBg: Background;
  /** Text colours on the cover / section backgrounds. */
  coverText: string;
  coverSub: string;
  card: string;
  cardText: string;
  muted: string;
  coverDecor: DecorKind[];
  contentDecor: DecorKind[];
  coverAlign: 'left' | 'center';
  upperTitles?: boolean;
  entrance: string;
  transition: TransitionKind;
}

const grad = (angle: number, a: string, b: string, c?: string): Background => ({
  kind: 'gradient',
  angle,
  stops: c
    ? [{ offset: 0, color: a }, { offset: 0.5, color: b }, { offset: 1, color: c }]
    : [{ offset: 0, color: a }, { offset: 1, color: b }],
});
const solid = (color: string): Background => ({ kind: 'solid', color });

const theme = (
  id: string,
  name: string,
  c: Theme['colors'],
  heading: string,
  body: string,
): Theme => ({ id, name, colors: c, fonts: { heading, body } });

export const STYLES: DesignStyle[] = [
  {
    id: 'aurora', name: 'Aurora',
    theme: theme('aurora', 'Aurora', { background: '#ffffff', text: '#334155', heading: '#1e1b4b', accent1: '#7c3aed', accent2: '#06b6d4', accent3: '#f472b6', accent4: '#facc15' }, 'Montserrat', 'Inter'),
    coverBg: grad(135, '#4c1d95', '#7c3aed', '#06b6d4'), contentBg: solid('#ffffff'), sectionBg: grad(135, '#6d28d9', '#0891b2'),
    coverText: '#ffffff', coverSub: '#e0e7ff', card: '#f5f3ff', cardText: '#1e1b4b', muted: '#64748b',
    coverDecor: ['blobs', 'ring'], contentDecor: ['topbar'], coverAlign: 'left', entrance: 'rise', transition: 'fade',
  },
  {
    id: 'corporate', name: 'Corporate Blue',
    theme: theme('corporate', 'Corporate Blue', { background: '#ffffff', text: '#1f2937', heading: '#0b2545', accent1: '#1d4ed8', accent2: '#38bdf8', accent3: '#0ea5e9', accent4: '#f59e0b' }, 'Montserrat', 'Inter'),
    coverBg: solid('#0b2545'), contentBg: solid('#f8fafc'), sectionBg: solid('#1d4ed8'),
    coverText: '#ffffff', coverSub: '#bfdbfe', card: '#ffffff', cardText: '#0b2545', muted: '#64748b',
    coverDecor: ['band', 'stripe'], contentDecor: ['sidebar'], coverAlign: 'left', entrance: 'pan', transition: 'push',
  },
  {
    id: 'sunset', name: 'Sunset Pop',
    theme: theme('sunset', 'Sunset Pop', { background: '#fff7ed', text: '#431407', heading: '#7c2d12', accent1: '#f97316', accent2: '#ec4899', accent3: '#facc15', accent4: '#8b5cf6' }, 'Poppins', 'Poppins'),
    coverBg: grad(120, '#f97316', '#ec4899'), contentBg: solid('#fff7ed'), sectionBg: grad(120, '#fb923c', '#db2777'),
    coverText: '#ffffff', coverSub: '#ffedd5', card: '#ffffff', cardText: '#7c2d12', muted: '#9a3412',
    coverDecor: ['blobs', 'dots'], contentDecor: ['blobs'], coverAlign: 'center', entrance: 'pop', transition: 'zoom',
  },
  {
    id: 'mono', name: 'Minimal Mono',
    theme: theme('mono', 'Minimal Mono', { background: '#fafaf9', text: '#292524', heading: '#0c0a09', accent1: '#0c0a09', accent2: '#a8a29e', accent3: '#57534e', accent4: '#d6d3d1' }, 'Playfair Display', 'Inter'),
    coverBg: solid('#fafaf9'), contentBg: solid('#fafaf9'), sectionBg: solid('#0c0a09'),
    coverText: '#0c0a09', coverSub: '#57534e', card: '#f5f5f4', cardText: '#0c0a09', muted: '#78716c',
    coverDecor: ['frame'], contentDecor: ['frame'], coverAlign: 'center', entrance: 'fade', transition: 'fade',
  },
  {
    id: 'forest', name: 'Forest',
    theme: theme('forest', 'Forest', { background: '#fefce8', text: '#1c2b1f', heading: '#14532d', accent1: '#15803d', accent2: '#a3a65b', accent3: '#ca8a04', accent4: '#65a30d' }, 'Lora', 'Inter'),
    coverBg: solid('#14532d'), contentBg: solid('#fefce8'), sectionBg: solid('#166534'),
    coverText: '#fefce8', coverSub: '#d9f99d', card: '#ffffff', cardText: '#14532d', muted: '#4d7c0f',
    coverDecor: ['halfCircle', 'ring'], contentDecor: ['arcs'], coverAlign: 'left', entrance: 'drift', transition: 'dissolve',
  },
  {
    id: 'tech', name: 'Tech Dark',
    theme: theme('tech', 'Tech Dark', { background: '#0f172a', text: '#cbd5e1', heading: '#f8fafc', accent1: '#22d3ee', accent2: '#a78bfa', accent3: '#34d399', accent4: '#f472b6' }, 'Montserrat', 'Inter'),
    coverBg: { kind: 'pattern', pattern: 'grid', fg: '#1e293b', bg: '#0f172a' }, contentBg: solid('#0f172a'), sectionBg: grad(135, '#0f172a', '#1e1b4b'),
    coverText: '#f8fafc', coverSub: '#67e8f9', card: '#1e293b', cardText: '#f8fafc', muted: '#94a3b8',
    coverDecor: ['ring', 'topbar'], contentDecor: ['topbar'], coverAlign: 'left', upperTitles: true, entrance: 'blur', transition: 'cube',
  },
  {
    id: 'classroom', name: 'Pastel Classroom',
    theme: theme('classroom', 'Pastel Classroom', { background: '#fffbeb', text: '#3f3f46', heading: '#1e3a8a', accent1: '#3b82f6', accent2: '#f472b6', accent3: '#fbbf24', accent4: '#34d399' }, 'Poppins', 'Poppins'),
    coverBg: solid('#fef3c7'), contentBg: solid('#fffbeb'), sectionBg: solid('#dbeafe'),
    coverText: '#1e3a8a', coverSub: '#be185d', card: '#ffffff', cardText: '#1e3a8a', muted: '#71717a',
    coverDecor: ['blobs', 'triangles'], contentDecor: ['dots'], coverAlign: 'center', entrance: 'bounce', transition: 'wipe',
  },
  {
    id: 'magenta', name: 'Bold Magenta',
    theme: theme('magenta', 'Bold Magenta', { background: '#fdf4ff', text: '#3b0764', heading: '#701a75', accent1: '#a21caf', accent2: '#facc15', accent3: '#f0abfc', accent4: '#22d3ee' }, 'Montserrat', 'Poppins'),
    coverBg: solid('#86198f'), contentBg: solid('#fdf4ff'), sectionBg: solid('#a21caf'),
    coverText: '#fefce8', coverSub: '#fde047', card: '#ffffff', cardText: '#701a75', muted: '#86198f',
    coverDecor: ['stripe', 'halfCircle'], contentDecor: ['stripe'], coverAlign: 'left', upperTitles: true, entrance: 'stomp', transition: 'split',
  },
  {
    id: 'teal', name: 'Teal Geometric',
    theme: theme('teal', 'Teal Geometric', { background: '#f0fdfa', text: '#134e4a', heading: '#134e4a', accent1: '#0f766e', accent2: '#f97316', accent3: '#fbbf24', accent4: '#14b8a6' }, 'Montserrat', 'Inter'),
    coverBg: solid('#f0fdfa'), contentBg: solid('#ffffff'), sectionBg: solid('#0f766e'),
    coverText: '#134e4a', coverSub: '#0f766e', card: '#f0fdfa', cardText: '#134e4a', muted: '#5f7f7c',
    coverDecor: ['triangles', 'band'], contentDecor: ['triangles'], coverAlign: 'left', entrance: 'wipe', transition: 'cover',
  },
  {
    id: 'ocean', name: 'Ocean Gradient',
    theme: theme('ocean', 'Ocean Gradient', { background: '#ffffff', text: '#1e293b', heading: '#0c4a6e', accent1: '#0284c7', accent2: '#2dd4bf', accent3: '#6366f1', accent4: '#f59e0b' }, 'Poppins', 'Inter'),
    coverBg: grad(160, '#0c4a6e', '#0284c7', '#38bdf8'), contentBg: solid('#ffffff'), sectionBg: grad(160, '#075985', '#0ea5e9'),
    coverText: '#ffffff', coverSub: '#bae6fd', card: '#f0f9ff', cardText: '#0c4a6e', muted: '#64748b',
    coverDecor: ['arcs', 'ring'], contentDecor: ['topbar'], coverAlign: 'center', upperTitles: true, entrance: 'zoom', transition: 'circle',
  },
  {
    id: 'sage', name: 'Sand & Sage',
    theme: theme('sage', 'Sand & Sage', { background: '#f5f1e8', text: '#3f3a32', heading: '#2f3a2f', accent1: '#7c9070', accent2: '#c9a66b', accent3: '#a3b18a', accent4: '#e9c46a' }, 'Lora', 'Inter'),
    coverBg: solid('#efe9dc'), contentBg: solid('#f5f1e8'), sectionBg: solid('#7c9070'),
    coverText: '#2f3a2f', coverSub: '#6b705c', card: '#ffffff', cardText: '#2f3a2f', muted: '#6b705c',
    coverDecor: ['sidebar', 'halfCircle'], contentDecor: ['sidebar'], coverAlign: 'left', upperTitles: true, entrance: 'baseline', transition: 'uncover',
  },
  {
    id: 'coral', name: 'Coral Fresh',
    theme: theme('coral', 'Coral Fresh', { background: '#ffffff', text: '#1f2937', heading: '#1e293b', accent1: '#f43f5e', accent2: '#1e3a8a', accent3: '#fb7185', accent4: '#fbbf24' }, 'Poppins', 'Inter'),
    coverBg: solid('#fff1f2'), contentBg: solid('#ffffff'), sectionBg: solid('#f43f5e'),
    coverText: '#1e293b', coverSub: '#e11d48', card: '#fff1f2', cardText: '#1e293b', muted: '#64748b',
    coverDecor: ['blobs', 'frame'], contentDecor: ['arcs'], coverAlign: 'center', entrance: 'flip', transition: 'flip',
  },
];

export const getStyle = (id: string) => STYLES.find((s) => s.id === id) ?? STYLES[0];

// ---------------------------------------------------------------- Decorations
function shape(
  kind: ShapeKind,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  extra: Partial<{ stroke: string; strokeWidth: number; opacity: number; rotation: number }> = {},
): SlideElement {
  return {
    id: uid(),
    type: 'shape',
    name: `Decor · ${name}`,
    shape: kind,
    x: Math.round(x),
    y: Math.round(y),
    w: Math.round(w),
    h: Math.round(h),
    rotation: extra.rotation ?? 0,
    opacity: extra.opacity ?? 1,
    fill,
    stroke: extra.stroke ?? 'transparent',
    strokeWidth: extra.strokeWidth ?? 0,
  };
}

/** Decorations for one slide. `dark` = drawn on a dark/coloured background. */
export function decorate(kinds: DecorKind[], s: DesignStyle, W: number, H: number, dark: boolean): SlideElement[] {
  const c = s.theme.colors;
  const soft = dark ? '#ffffff' : c.accent1;
  const out: SlideElement[] = [];
  const m = Math.min(W, H);
  for (const k of kinds) {
    switch (k) {
      case 'sidebar':
        out.push(shape('rect', 'Side bar', 0, 0, W * 0.035, H, c.accent1));
        break;
      case 'topbar':
        out.push(shape('rect', 'Top bar', 0, 0, W * 0.7, H * 0.014, c.accent1));
        out.push(shape('rect', 'Top bar accent', W * 0.7, 0, W * 0.3, H * 0.014, c.accent2));
        break;
      case 'blobs':
        out.push(shape('ellipse', 'Blob', W - m * 0.42, -m * 0.22, m * 0.62, m * 0.62, dark ? '#ffffff' : c.accent2, { opacity: dark ? 0.12 : 0.18 }));
        out.push(shape('ellipse', 'Blob', -m * 0.18, H - m * 0.32, m * 0.48, m * 0.48, dark ? '#ffffff' : c.accent1, { opacity: dark ? 0.1 : 0.14 }));
        break;
      case 'band':
        out.push(shape('parallelogram', 'Band', W * 0.66, 0, W * 0.42, H, dark ? c.accent1 : c.accent1, { opacity: dark ? 0.9 : 0.12 }));
        break;
      case 'ring':
        out.push(shape('ellipse', 'Ring', W * 0.72, H * 0.42, m * 0.5, m * 0.5, 'transparent', { stroke: dark ? '#ffffff' : c.accent2, strokeWidth: 3, opacity: 0.45 }));
        out.push(shape('ellipse', 'Dot', W * 0.7, H * 0.4, m * 0.06, m * 0.06, dark ? c.accent4 : c.accent2));
        break;
      case 'triangles':
        out.push(shape('triangle', 'Triangle', -m * 0.05, H - m * 0.26, m * 0.34, m * 0.3, c.accent2, { opacity: 0.85, rotation: 12 }));
        out.push(shape('rightTriangle', 'Corner', W - m * 0.22, 0, m * 0.22, m * 0.22, c.accent1, { rotation: 180 }));
        break;
      case 'frame':
        out.push(shape('rect', 'Frame', W * 0.03, H * 0.05, W * 0.94, H * 0.9, 'transparent', { stroke: dark ? '#ffffff' : c.accent1, strokeWidth: 2, opacity: 0.6 }));
        break;
      case 'halfCircle':
        out.push(shape('ellipse', 'Half circle', W - m * 0.36, H * 0.5 - m * 0.36, m * 0.72, m * 0.72, dark ? c.accent2 : c.accent3, { opacity: dark ? 0.85 : 0.5 }));
        break;
      case 'stripe':
        out.push(shape('rect', 'Stripe', 0, H * 0.94, W, H * 0.06, c.accent2));
        break;
      case 'dots':
        for (let r = 0; r < 3; r++)
          for (let col = 0; col < 4; col++)
            out.push(shape('ellipse', 'Dot', W * 0.86 + col * m * 0.035, H * 0.07 + r * m * 0.035, m * 0.012, m * 0.012, soft, { opacity: 0.5 }));
        break;
      case 'arcs':
        out.push(shape('ellipse', 'Arc', W - m * 0.3, H - m * 0.3, m * 0.6, m * 0.6, 'transparent', { stroke: dark ? '#ffffff' : c.accent1, strokeWidth: 3, opacity: 0.35 }));
        out.push(shape('ellipse', 'Arc', W - m * 0.2, H - m * 0.2, m * 0.4, m * 0.4, 'transparent', { stroke: dark ? '#ffffff' : c.accent2, strokeWidth: 3, opacity: 0.35 }));
        break;
    }
  }
  return out;
}
