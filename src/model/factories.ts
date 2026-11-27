import { nanoid } from 'nanoid';
import { current, isDraft } from 'immer';
import {
  SCHEMA_VERSION,
  type AnimationStep,
  type ImageElement,
  type Layout,
  type LineElement,
  type Master,
  type Presentation,
  type ShapeElement,
  type ShapeKind,
  type Size,
  type Slide,
  type SlideElement,
  type TextElement,
  type TextStyle,
  type Theme,
} from './types';
import { builtInLayouts, DEFAULT_LAYOUT_ID, TITLE_LAYOUT_ID } from './layouts';

export const uid = (): string => nanoid(10);

export const SLIDE_SIZES = {
  widescreen: { w: 1920, h: 1080, label: 'Widescreen 16:9' },
  standard: { w: 1440, h: 1080, label: 'Standard 4:3' },
  square: { w: 1080, h: 1080, label: 'Square 1:1' },
  story: { w: 1080, h: 1920, label: 'Story 9:16' },
  a4: { w: 1754, h: 1240, label: 'A4 landscape' },
} as const;

export const DEFAULT_THEME: Theme = {
  id: 'theme-office',
  name: 'Clean',
  colors: {
    background: '#ffffff',
    text: '#1f2937',
    heading: '#111827',
    accent1: '#7c3aed',
    accent2: '#06b6d4',
    accent3: '#f59e0b',
    accent4: '#ef4444',
  },
  fonts: { heading: 'Montserrat', body: 'Inter' },
};

export function textStyle(theme: Theme, overrides: Partial<TextStyle> = {}): TextStyle {
  return {
    fontFamily: theme.fonts.body,
    fontSize: 36,
    color: theme.colors.text,
    align: 'left',
    verticalAlign: 'top',
    lineHeight: 1.25,
    letterSpacing: 0,
    ...overrides,
  };
}

const base = (name: string, x: number, y: number, w: number, h: number) => ({
  id: uid(),
  name,
  x,
  y,
  w,
  h,
  rotation: 0,
  opacity: 1,
});

export function createText(
  theme: Theme,
  opts: Partial<Omit<TextElement, 'type' | 'style'>> & { style?: Partial<TextStyle> } = {},
): TextElement {
  const { style, ...rest } = opts;
  return {
    ...base('Text', 200, 200, 800, 120),
    type: 'text',
    html: '<p>Add your text</p>',
    ...rest,
    style: textStyle(theme, style),
  };
}

export function createShape(
  theme: Theme,
  shape: ShapeKind,
  opts: Partial<Omit<ShapeElement, 'type' | 'shape'>> = {},
): ShapeElement {
  return {
    ...base(shapeLabel(shape), 760, 340, 400, 400),
    type: 'shape',
    shape,
    fill: theme.colors.accent1,
    stroke: 'transparent',
    strokeWidth: 0,
    ...opts,
  };
}

export function createLine(theme: Theme, opts: Partial<Omit<LineElement, 'type'>> = {}): LineElement {
  return {
    ...base('Line', 660, 520, 600, 40), // the line is drawn across the box's vertical middle
    type: 'line',
    stroke: theme.colors.text,
    strokeWidth: 6,
    dash: 'solid',
    ...opts,
  };
}

export function createImage(src: string, natural: Size, slide: Size): ImageElement {
  // Fit into 60% of the slide, centered, keeping the aspect ratio.
  const maxW = slide.w * 0.6;
  const maxH = slide.h * 0.6;
  const scale = Math.min(maxW / natural.w, maxH / natural.h, 1);
  const w = Math.round(natural.w * scale);
  const h = Math.round(natural.h * scale);
  return {
    ...base('Image', Math.round((slide.w - w) / 2), Math.round((slide.h - h) / 2), w, h),
    type: 'image',
    src,
  };
}

export function shapeLabel(shape: ShapeKind): string {
  const spaced = shape.replace(/([A-Z])/g, ' $1').replace(/(\d)/, ' $1');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Deep-clone an element (and group children) with fresh ids. */
export function cloneElement<T extends SlideElement>(el: T, offset = 0): T {
  const copy = plainClone(el);
  const reid = (e: SlideElement) => {
    e.id = uid();
    if (e.type === 'group') e.children.forEach(reid);
  };
  reid(copy);
  copy.x += offset;
  copy.y += offset;
  return copy;
}

export function createMaster(theme: Theme): Master {
  return {
    id: 'master-1',
    name: 'Office Theme',
    background: { kind: 'solid', color: theme.colors.background },
    elements: [],
  };
}

export function createSlide(deck: Pick<Presentation, 'layouts'>, layoutId = DEFAULT_LAYOUT_ID): Slide {
  const layout: Layout | undefined =
    deck.layouts.find((l) => l.id === layoutId) ?? deck.layouts[0];
  return {
    id: uid(),
    layoutId: layout?.id ?? layoutId,
    elements: layout ? layout.placeholders.map((p) => cloneElement(p)) : [],
    timeline: [],
    notes: '',
    transition: { kind: 'none', durationMs: 500 },
    advance: { onClick: true },
  };
}

/**
 * Copy elements with fresh ids, plus the timeline steps that animate them (re-pointed at the
 * copies). Used for duplicating slides and for copy/paste/duplicate of elements.
 */
export function cloneWithSteps(
  elements: readonly SlideElement[],
  steps: readonly AnimationStep[],
  offset = 0,
): { elements: SlideElement[]; steps: AnimationStep[] } {
  const idMap = new Map<string, string>();
  const copies = elements.map((e) => {
    const c = cloneElement(e, offset);
    idMap.set(e.id, c.id);
    return c;
  });
  const copiedSteps = steps
    .filter((s) => idMap.has(s.elementId))
    .map((s) => ({ ...plainClone(s), id: uid(), elementId: idMap.get(s.elementId)! }));
  return { elements: copies, steps: copiedSteps };
}

export function duplicateSlide(slide: Slide): Slide {
  const { elements, steps } = cloneWithSteps(slide.elements, slide.timeline ?? []);
  return { ...plainClone(slide), id: uid(), elements, timeline: steps };
}

export function createPresentation(
  opts: { title?: string; size?: Size; theme?: Theme } = {},
): Presentation {
  const theme = opts.theme ?? DEFAULT_THEME;
  const size = opts.size ?? { w: 1920, h: 1080 };
  const master = createMaster(theme);
  const layouts = builtInLayouts(master.id, size, theme);
  const now = Date.now();
  const deck: Presentation = {
    id: uid(),
    version: SCHEMA_VERSION,
    title: opts.title ?? 'Untitled presentation',
    size,
    theme,
    masters: [master],
    layouts,
    sections: [],
    slides: [],
    comments: [],
    createdAt: now,
    updatedAt: now,
  };
  deck.slides.push(createSlide(deck, TITLE_LAYOUT_ID));
  return deck;
}

/** structuredClone that also works on Immer drafts (which are Proxies and can't be cloned directly). */
function plainClone<T>(value: T): T {
  return structuredClone(isDraft(value) ? (current(value as never) as T) : value);
}
