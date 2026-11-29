import { BLUEPRINTS, getBlueprint, type Category } from './blueprints';
import { getStyle } from './styles';
import { generateDeck } from './generator';
import type { Presentation } from '../model/types';
import { levelRange, type LevelId, type Subject } from './levels';
import { DESIGNS, buildDesign, getDesign } from './designs/catalog';
import { getFormat, type FormatGroup } from './designs/formats';

export interface TemplateEntry {
  id: string;
  blueprintId: string;
  styleId: string;
  name: string;
  styleName: string;
  category: Category;
  description: string;
  slideCount: number;
  levels?: LevelId[];
  subject?: Subject;
  /** "Create a design" group: Presentation for decks, or Social Media, Print, Doc… */
  group: FormatGroup;
  /** Design templates (posts, flyers, docs…) are built from designs/catalog.ts instead of a blueprint. */
  designId?: string;
  formatId?: string;
  formatName?: string;
  size?: { w: number; h: number };
  video?: boolean;
}

/** Each blueprint shown in two hand-picked styles. */
const PAIRS: Record<string, [string, string]> = {
  'interactive-lesson': ['chalkboard', 'crayon'],
  'quiz-game': ['crayon', 'tech'],
  'vocab-builder': ['notebook', 'classroom'],
  'science-lab': ['chalkboard', 'teal'],
  'history-story': ['notebook', 'sage'],
  'math-solving': ['chalkboard', 'notebook'],
  'welcome-class': ['crayon', 'sunset'],
  phonics: ['rainbow', 'crayon'],
  counting: ['crayon', 'rainbow'],
  'show-tell': ['rainbow', 'classroom'],
  'story-time': ['classroom', 'notebook'],
  'book-report': ['notebook', 'sage'],
  geography: ['teal', 'ocean'],
  coding: ['tech', 'chalkboard'],
  equations: ['chalkboard', 'campus'],
  'essay-writing': ['campus', 'notebook'],
  'exam-revision': ['campus', 'corporate'],
  debate: ['magenta', 'campus'],
  'research-project': ['campus', 'mono'],
  literature: ['mono', 'campus'],
  'health-pe': ['sunset', 'crayon'],
  'art-music': ['rainbow', 'coral'],
  'business-project': ['ocean', 'corporate'],
  'group-project': ['teal', 'classroom'],
  'pitch-deck': ['aurora', 'tech'],
  lesson: ['classroom', 'forest'],
  'marketing-plan': ['sunset', 'coral'],
  statistics: ['magenta', 'tech'],
  'simple-project': ['sage', 'mono'],
  portfolio: ['mono', 'coral'],
  workshop: ['sunset', 'aurora'],
  thesis: ['corporate', 'sage'],
  'product-launch': ['aurora', 'ocean'],
  'status-report': ['corporate', 'teal'],
  'about-me': ['coral', 'classroom'],
  'company-profile': ['forest', 'ocean'],
};

export const TEMPLATES: TemplateEntry[] = BLUEPRINTS.flatMap((bp) =>
  (bp.styles ?? PAIRS[bp.id] ?? ['aurora', 'mono']).map((styleId) => ({
    id: `${bp.id}--${styleId}`,
    blueprintId: bp.id,
    styleId,
    name: bp.name,
    styleName: getStyle(styleId).name,
    category: bp.category,
    description: bp.description,
    slideCount: bp.slides.length,
    levels: bp.levels,
    subject: bp.subject,
    group: 'Presentation' as const,
  })),
);

const GROUP_CATEGORY: Record<FormatGroup, Category> = {
  Presentation: 'Business',
  'Social Media': 'Marketing',
  Video: 'Marketing',
  Print: 'Events',
  Doc: 'Business',
  Whiteboard: 'Business',
  Sheet: 'Report',
  Code: 'Education',
  Website: 'Marketing',
  Email: 'Marketing',
  'Photo Editor': 'Personal',
};

/** Design templates for every format, each in two styles. */
export const DESIGN_TEMPLATES: TemplateEntry[] = DESIGNS.flatMap((d) => {
  const fmt = getFormat(d.format);
  return d.styles.map((styleId) => ({
    id: `design:${d.id}--${styleId}`,
    blueprintId: '',
    designId: d.id,
    styleId,
    name: d.name,
    styleName: getStyle(styleId).name,
    category: GROUP_CATEGORY[d.group],
    description: d.description,
    slideCount: 0, // pageCount() builds the design to count its pages
    group: d.group,
    formatId: fmt.id,
    formatName: fmt.name,
    size: { w: fmt.w, h: fmt.h },
    video: d.video,
  }));
});

export const ALL_TEMPLATES: TemplateEntry[] = [...TEMPLATES, ...DESIGN_TEMPLATES];

/** Preview for any gallery entry (deck blueprint or design). */
export function previewEntry(t: Pick<TemplateEntry, 'blueprintId' | 'designId'>, styleId: string, level?: LevelId): Presentation {
  if (!t.designId) return previewDeck(t.blueprintId, styleId, level);
  const key = `design:${t.designId}--${styleId}`;
  let deck = cache.get(key);
  if (!deck) {
    deck = buildDesign(t.designId, styleId);
    cache.set(key, deck);
  }
  return deck;
}

/** Page count for a design (built once, then cached). */
export function pageCount(t: TemplateEntry): number {
  return t.designId ? previewEntry(t, t.styleId).slides.length : t.slideCount;
}

const cache = new Map<string, Presentation>();

/** A preview deck for a template (cached; ids are regenerated when a deck is created). */
export function previewDeck(blueprintId: string, styleId: string, level?: LevelId): Presentation {
  const lvl = level ?? defaultLevel(blueprintId);
  const key = `${blueprintId}--${styleId}--${lvl ?? ''}`;
  let deck = cache.get(key);
  if (!deck) {
    deck = generateDeck({ blueprintId, styleId, animate: true, level: lvl });
    cache.set(key, deck);
  }
  return deck;
}

/** The level a template is shown at by default: the middle of the range it suits. */
export function defaultLevel(blueprintId: string): LevelId | undefined {
  const lv = getBlueprint(blueprintId).levels;
  return lv?.length ? lv[Math.floor((lv.length - 1) / 2)] : undefined;
}

export function searchTemplates(
  query: string,
  category: Category | 'All',
  level: LevelId | 'all' = 'all',
  subject: Subject | 'all' = 'all',
  group: FormatGroup | 'All' = 'All',
  formatId: string | 'all' = 'all',
): TemplateEntry[] {
  const q = query.trim().toLowerCase();
  return ALL_TEMPLATES.filter((t) => {
    if (group !== 'All' && t.group !== group) return false;
    if (formatId !== 'all' && t.formatId !== formatId) return false;
    if (t.designId) {
      // Design templates have no grade levels or subjects; the category chip still narrows them.
      if (level !== 'all' || subject !== 'all') return false;
      if (category !== 'All' && t.category !== category) return false;
      if (!q) return true;
      const d = getDesign(t.designId);
      const hay = `${t.name} ${t.styleName} ${t.group} ${t.formatName} ${t.description} ${d.tags ?? ''}`.toLowerCase();
      return q.split(/\s+/).every((w) => hay.includes(w));
    }
    if (category !== 'All' && t.category !== category) return false;
    if (level !== 'all' && !t.levels?.includes(level)) return false;
    if (subject !== 'all' && t.subject !== subject) return false;
    if (!q) return true;
    const bp = getBlueprint(t.blueprintId);
    const hay = `${t.name} ${t.styleName} ${t.category} presentation slides deck ${t.description} ${bp.defaultTopic} ${levelRange(t.levels)} ${t.levels?.join(' ') ?? ''} ${t.subject ?? ''}`.toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  });
}
