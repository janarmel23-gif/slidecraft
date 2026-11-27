import { describe, expect, it } from 'vitest';
import { BLUEPRINTS } from './blueprints';
import { STYLES } from './styles';
import { generateDeck, pickSlides } from './generator';
import { TEMPLATES, searchTemplates } from './gallery';
import { migrate } from '../model/migrations';
import { SCHEMA_VERSION } from '../model/types';

describe('template generator', () => {
  it('builds every blueprint in every style with all elements on the slide', () => {
    for (const bp of BLUEPRINTS) {
      for (const st of STYLES) {
        const deck = generateDeck({ blueprintId: bp.id, styleId: st.id });
        expect(deck.version).toBe(SCHEMA_VERSION);
        expect(deck.slides).toHaveLength(bp.slides.length);
        for (const slide of deck.slides) {
          expect(slide.elements.length).toBeGreaterThan(0);
          for (const el of slide.elements) {
            if (el.name.startsWith('Decor')) continue; // decorations may bleed off the edge
            expect(el.x).toBeGreaterThanOrEqual(-1);
            expect(el.y).toBeGreaterThanOrEqual(-1);
            expect(el.x + el.w).toBeLessThanOrEqual(deck.size.w + 1);
            expect(el.y + el.h).toBeLessThanOrEqual(deck.size.h + 1);
          }
        }
        expect(() => migrate(structuredClone(deck))).not.toThrow();
      }
    }
  });

  it('respects the requested slide count, keeping cover and closing', () => {
    const bp = BLUEPRINTS[0];
    for (const n of [3, 5, 12, 15]) {
      const specs = pickSlides(bp, n);
      expect(specs).toHaveLength(n);
      expect(specs[0].kind).toBe('cover');
      expect(specs[n - 1].kind).toBe('closing');
    }
  });

  it('puts the topic in and escapes HTML', () => {
    const deck = generateDeck({ blueprintId: 'pitch-deck', styleId: 'aurora', topic: 'Tacos <b>& more</b>' });
    expect(deck.title).toBe('Tacos <b>& more</b>');
    const title = deck.slides[0].elements.find((e) => e.placeholder === 'title');
    expect(title && 'html' in title && title.html).toBe('Tacos &lt;b&gt;&amp; more&lt;/b&gt;');
  });

  it('adds animations and transitions when asked', () => {
    const deck = generateDeck({ blueprintId: 'lesson', styleId: 'classroom', animate: true });
    expect(deck.slides.every((s) => s.timeline.length > 0)).toBe(true);
    expect(deck.slides[0].transition.kind).toBe('none');
    expect(deck.slides[1].transition.kind).toBe('wipe');
    const ids = new Set(deck.slides.flatMap((s) => s.elements.map((e) => e.id)));
    expect(deck.slides.flatMap((s) => s.timeline).every((st) => ids.has(st.elementId))).toBe(true);
  });

  it('works for non-widescreen sizes', () => {
    const deck = generateDeck({ blueprintId: 'about-me', styleId: 'coral', size: { w: 1080, h: 1920 } });
    expect(deck.size).toEqual({ w: 1080, h: 1920 });
    expect(deck.slides[0].elements.some((e) => e.placeholder === 'title')).toBe(true);
  });
});

describe('template gallery', () => {
  it('offers many templates across every category, searchable', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(28);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    expect(searchTemplates('pitch', 'All').every((t) => t.blueprintId === 'pitch-deck')).toBe(true);
    expect(searchTemplates('', 'Education').every((t) => t.category === 'Education')).toBe(true);
    expect(searchTemplates('zzzz-nothing', 'All')).toHaveLength(0);
  });
});
