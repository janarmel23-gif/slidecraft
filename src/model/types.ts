/**
 * SlideCraft document model.
 * Coordinates are in slide pixels (a 16:9 deck is 1920×1080). The canvas scales them for display.
 * Bump SCHEMA_VERSION and add a migration in migrations.ts whenever the saved shape changes.
 */
export const SCHEMA_VERSION = 2;

export type Id = string;

export interface Size {
  w: number;
  h: number;
}

// ---------- Fills & backgrounds ----------
export interface GradientStop {
  offset: number; // 0..1
  color: string;
}
export type Background =
  | { kind: 'solid'; color: string }
  | { kind: 'gradient'; angle: number; stops: GradientStop[] }
  | { kind: 'image'; src: string; fit: 'cover' | 'contain' | 'tile' }
  | { kind: 'pattern'; pattern: 'dots' | 'grid' | 'stripes' | 'checks' | 'lines'; fg: string; bg: string };

// ---------- Effects (WordArt / shape effects) ----------
export interface Shadow {
  x: number;
  y: number;
  blur: number;
  color: string;
}
export interface Effects {
  shadow?: Shadow;
  glow?: { radius: number; color: string };
  reflection?: { distance: number; opacity: number };
  bevel?: { depth: number };
  rotate3d?: { x: number; y: number; perspective: number };
}

// ---------- Animations ----------
export type AnimationType = 'entrance' | 'emphasis' | 'exit' | 'motionPath';
/**
 * PowerPoint start options. A step that starts "with/after previous" at the top of the
 * timeline plays automatically when the slide appears (Canva-style).
 */
export type AnimationTrigger = 'onClick' | 'withPrev' | 'afterPrev';
export type Direction = 'left' | 'right' | 'up' | 'down';

/** One row of a slide's Animation Pane. */
export interface AnimationStep {
  id: Id;
  elementId: Id;
  type: AnimationType;
  effect: string; // id from src/animation/effects.ts, e.g. 'rise', 'pulse', 'wipeOut', 'arc'
  trigger: AnimationTrigger;
  delayMs: number;
  durationMs: number;
  direction?: Direction;
  /** Motion paths only: how far the element travels, in slide pixels. */
  distance?: number;
}

export type Link =
  | { kind: 'url'; href: string }
  | { kind: 'slide'; slideId: Id }
  | { kind: 'nav'; to: 'next' | 'prev' | 'first' | 'last' };

// ---------- Elements ----------
export type PlaceholderRole = 'title' | 'subtitle' | 'body' | 'body2' | 'footer';

export interface ElementBase {
  id: Id;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number; // degrees
  opacity: number; // 0..1
  locked?: boolean;
  hidden?: boolean;
  placeholder?: PlaceholderRole;
  link?: Link;
  effects?: Effects;
  /** Alternative text read by screen readers (Review → Check Accessibility). */
  alt?: string;
}

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  color: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  align: 'left' | 'center' | 'right' | 'justify';
  verticalAlign: 'top' | 'middle' | 'bottom';
  lineHeight: number;
  letterSpacing: number;
  /** Text columns (PowerPoint's Add or Remove Columns); 1 when unset. */
  columns?: number;
  /** Outline around each letter (WordArt-style text outline). */
  outline?: { color: string; width: number };
  /** Font size before a bilingual translation shrank the text to fit (restored when it is removed). */
  bilingualBase?: number;
}

export interface TextElement extends ElementBase {
  type: 'text';
  html: string; // TipTap/ProseMirror HTML
  style: TextStyle;
}

export type ShapeKind =
  | 'rect'
  | 'roundRect'
  | 'ellipse'
  | 'triangle'
  | 'rightTriangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'star5'
  | 'arrowRight'
  | 'arrowLeft'
  | 'chevron'
  | 'parallelogram'
  | 'heart'
  | 'callout'
  | 'cloud';

export interface ShapeElement extends ElementBase {
  type: 'shape';
  shape: ShapeKind;
  fill: string;
  /** Opacity of the fill only (0..1, default 1); the border and text stay solid. */
  fillOpacity?: number;
  stroke: string;
  strokeWidth: number;
  html?: string; // optional text inside a shape
  style?: TextStyle;
}

export interface LineElement extends ElementBase {
  type: 'line';
  stroke: string;
  strokeWidth: number;
  dash?: 'solid' | 'dash' | 'dot';
  startArrow?: boolean;
  endArrow?: boolean;
}

/**
 * A frame clips a picture to a shape or to freehand strokes (Canva-style "Change to frame").
 * Coordinates are in the frame's own viewBox, stretched to the element box.
 */
export type ImageFrame =
  | { kind: 'shape'; shape: ShapeKind }
  | { kind: 'strokes'; viewW: number; viewH: number; strokes: { points: number[]; width: number }[] };

export interface ImageElement extends ElementBase {
  type: 'image';
  /** 'asset:<id>' for uploads, or a URL / data URL. Empty for a frame that has no photo yet. */
  src: string;
  frame?: ImageFrame;
  crop?: { x: number; y: number; w: number; h: number }; // fractions 0..1
  radius?: number;
  filters?: {
    brightness?: number;
    contrast?: number;
    saturation?: number;
    temperature?: number;
    blur?: number;
    grayscale?: number;
    sepia?: number;
    hue?: number;
  };
  flipX?: boolean;
  flipY?: boolean;
}

export interface MediaElement extends ElementBase {
  type: 'video' | 'audio';
  src: string;
  poster?: string;
  trimStart?: number;
  trimEnd?: number;
  autoplay?: boolean;
  loop?: boolean;
}

export interface TableCell {
  html: string;
  fill?: string;
  colSpan?: number;
  rowSpan?: number;
}
export interface TableElement extends ElementBase {
  type: 'table';
  rows: TableCell[][];
  colWidths: number[]; // fractions
  headerRow: boolean;
  banded: boolean;
  borderColor: string;
  /** Cell text style (size, font, colour). */
  style?: TextStyle;
  headerFill?: string;
  headerColor?: string;
  bandFill?: string;
  fill?: string;
}

export interface ChartElement extends ElementBase {
  type: 'chart';
  chartType: 'bar' | 'column' | 'line' | 'pie' | 'doughnut' | 'area';
  labels: string[];
  series: { name: string; values: number[]; color?: string }[];
  title?: string;
  showLegend?: boolean;
  showValues?: boolean;
  textColor?: string;
  fontFamily?: string;
}

export interface SmartArtElement extends ElementBase {
  type: 'smartart';
  layout: 'process' | 'hierarchy' | 'cycle' | 'list';
  items: { text: string; children?: { text: string }[] }[];
  color: string;
}

export interface IconElement extends ElementBase {
  type: 'icon';
  svg: string;
  color: string;
}

/** Classroom activities that become interactive in the slide show (and the HTML player). */
export type WidgetKind = 'spinner' | 'scoreboard' | 'timer' | 'match';
export interface WidgetElement extends ElementBase {
  type: 'widget';
  widget: WidgetKind;
  /** Spinner names or scoreboard teams. */
  items: string[];
  /** Matching game pairs. */
  pairs?: { left: string; right: string }[];
  /** Timer length in seconds. */
  seconds?: number;
  colors: string[];
  fontFamily: string;
  textColor: string;
}

/** Freehand drawing (pen, marker, highlighter, signature). Paths use the element box as viewBox. */
export interface DrawingElement extends ElementBase {
  type: 'drawing';
  /** Size of the box the paths were drawn in; paths scale with the element. */
  viewW: number;
  viewH: number;
  /** Each stroke is a flat [x0, y0, x1, y1, …] list in viewBox units. */
  strokes: { points: number[]; color: string; width: number; opacity: number }[];
}

export interface GroupElement extends ElementBase {
  type: 'group';
  children: SlideElement[];
}

export interface ZoomElement extends ElementBase {
  type: 'zoom';
  target: { kind: 'slide'; slideId: Id } | { kind: 'section'; sectionId: Id };
  returnToZoom: boolean;
}

export type SlideElement =
  | TextElement
  | ShapeElement
  | LineElement
  | ImageElement
  | MediaElement
  | TableElement
  | ChartElement
  | SmartArtElement
  | IconElement
  | DrawingElement
  | WidgetElement
  | GroupElement
  | ZoomElement;

export type ElementType = SlideElement['type'];

// ---------- Slides, layouts, masters ----------
export type TransitionKind =
  | 'none'
  | 'fade'
  | 'dissolve'
  | 'push'
  | 'wipe'
  | 'split'
  | 'circle'
  | 'zoom'
  | 'cover'
  | 'uncover'
  | 'flip'
  | 'cube'
  | 'diamond'
  | 'spin'
  | 'swirl'
  | 'drop'
  | 'morph';

export interface Transition {
  kind: TransitionKind;
  durationMs: number;
  direction?: Direction;
}

export interface Slide {
  id: Id;
  layoutId: Id;
  sectionId?: Id;
  background?: Background; // overrides layout/master background
  elements: SlideElement[];
  /** Ordered animation steps (the Animation Pane). */
  timeline: AnimationStep[];
  notes: string;
  transition: Transition;
  advance: { onClick: boolean; afterMs?: number };
  hidden?: boolean;
}

export interface Layout {
  id: Id;
  masterId: Id;
  name: string;
  /** Placeholder elements copied onto a slide when it is created with this layout. */
  placeholders: SlideElement[];
  /** Decorative elements shown on every slide that uses this layout. */
  elements: SlideElement[];
  background?: Background;
}

export interface Master {
  id: Id;
  name: string;
  background: Background;
  elements: SlideElement[];
}

export interface Theme {
  id: Id;
  name: string;
  colors: {
    background: string;
    text: string;
    heading: string;
    accent1: string;
    accent2: string;
    accent3: string;
    accent4: string;
  };
  fonts: { heading: string; body: string };
}

export interface Section {
  id: Id;
  name: string;
}

export interface Comment {
  id: Id;
  slideId: Id;
  elementId?: Id;
  author: string;
  text: string;
  createdAt: number;
  resolved: boolean;
  replies: { id: Id; author: string; text: string; createdAt: number }[];
}

export type DriveFormat = 'project' | 'pptx' | 'slides';
export interface DriveLink {
  fileId: string;
  name: string;
  webViewLink?: string;
  savedAt: number;
}

export interface Presentation {
  id: Id;
  version: number;
  title: string;
  size: Size;
  theme: Theme;
  masters: Master[];
  layouts: Layout[];
  sections: Section[];
  slides: Slide[];
  brandKitId?: Id;
  comments: Comment[];
  /** Copies saved to the user's Google Drive, by format (re-saving updates the same file). */
  drive?: Partial<Record<DriveFormat, DriveLink>>;
  createdAt: number;
  updatedAt: number;
}
