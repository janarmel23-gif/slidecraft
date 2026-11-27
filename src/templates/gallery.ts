import { BLUEPRINTS, getBlueprint, type Category } from './blueprints';
import { getStyle } from './styles';
import { generateDeck } from './generator';
import type { Presentation } from '../model/types';

export interface TemplateEntry {
  id: string;
  blueprintId: string;
  styleId: string;
  name: string;
  styleName: string;
  category: Category;
  description: string;
  slideCount: number;
}

/** Each blueprint shown in two hand-picked styles. */
const PAIRS: Record<string, [string, string]> = {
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
  (PAIRS[bp.id] ?? ['aurora', 'mono']).map((styleId) => ({
    id: `${bp.id}--${styleId}`,
    blueprintId: bp.id,
    styleId,
    name: bp.name,
    styleName: getStyle(styleId).name,
    category: bp.category,
    description: bp.description,
    slideCount: bp.slides.length,
  })),
);

const cache = new Map<string, Presentation>();

/** A preview deck for a template (cached; ids are regenerated when a deck is created). */
export function previewDeck(blueprintId: string, styleId: string): Presentation {
  const key = `${blueprintId}--${styleId}`;
  let deck = cache.get(key);
  if (!deck) {
    deck = generateDeck({ blueprintId, styleId, animate: true });
    cache.set(key, deck);
  }
  return deck;
}

export function searchTemplates(query: string, category: Category | 'All'): TemplateEntry[] {
  const q = query.trim().toLowerCase();
  return TEMPLATES.filter((t) => {
    if (category !== 'All' && t.category !== category) return false;
    if (!q) return true;
    const bp = getBlueprint(t.blueprintId);
    const hay = `${t.name} ${t.styleName} ${t.category} ${t.description} ${bp.defaultTopic}`.toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  });
}
