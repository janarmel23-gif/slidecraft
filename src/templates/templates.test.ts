import { describe, expect, it } from 'vitest';
import { BLUEPRINTS } from './blueprints';
import { STYLES } from './styles';
import { generateDeck, pickSlides } from './generator';
import { TEMPLATES, searchTemplates } from './gallery';
import { ALL_LEVELS, getLevel, levelRange } from './levels';
import { migrate } from '../model/migrations';
import { SCHEMA_VERSION } from '../model/types';

describe('template generator', () => {
  it('builds every blueprint in every style with all elements on the slide', { timeout: 30000 }, () => {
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

describe('grade levels and teaching templates', () => {
  it('builds every teaching blueprint at every level it supports', () => {
    for (const bp of BLUEPRINTS.filter((b) => b.levels)) {
      for (const level of bp.levels!) {
        const deck = generateDeck({ blueprintId: bp.id, styleId: getLevel(level)!.styles[0], level, animate: true });
        const json = JSON.stringify(deck);
        expect(json).not.toContain('{level}');
        expect(json).not.toContain('{topic}');
        for (const s of deck.slides) for (const st of s.timeline) expect(s.elements.some((e) => e.id === st.elementId)).toBe(true);
      }
    }
  });

  it('gives younger classes fewer quiz choices but keeps the right answer', () => {
    const early = generateDeck({ blueprintId: 'quiz-game', styleId: 'rainbow', level: 'early' });
    const older = generateDeck({ blueprintId: 'quiz-game', styleId: 'campus', level: 'upperSecondary' });
    const answers = (d: typeof early) => d.slides[2].elements.filter((e) => e.name.startsWith('Answer'));
    expect(answers(early)).toHaveLength(3);
    expect(answers(older)).toHaveLength(4);
    expect(answers(early).filter((e) => e.name.includes('(correct)'))).toHaveLength(1);
  });

  it('labels slides with the class level and scales text for younger readers', () => {
    const k = generateDeck({ blueprintId: 'interactive-lesson', styleId: 'rainbow', level: 'early' });
    const hs = generateDeck({ blueprintId: 'interactive-lesson', styleId: 'rainbow', level: 'upperSecondary' });
    expect(JSON.stringify(k.slides[0])).toContain('Kindergarten');
    expect(JSON.stringify(hs.slides[0])).toContain('Grades 10–12');
    const size = (d: typeof k) => (d.slides[0].elements.find((e) => e.placeholder === 'title') as { style: { fontSize: number } }).style.fontSize;
    expect(size(k)).toBeGreaterThan(size(hs));
  });

  it('quiz slides reveal the answer on click with confetti', () => {
    const deck = generateDeck({ blueprintId: 'quiz-game', styleId: 'crayon' });
    const quiz = deck.slides[2];
    expect(quiz.timeline[0].trigger).toBe('onClick');
    expect(quiz.timeline.map((s) => s.effect)).toEqual(expect.arrayContaining(['tada', 'pop', 'confetti']));
  });

  it('formats level ranges', () => {
    expect(levelRange(ALL_LEVELS)).toBe('All grades');
    expect(levelRange(['early', 'primary'])).toBe('Grades K–3');
    expect(levelRange(['lowerSecondary', 'upperSecondary'])).toBe('Grades 7–12');
    expect(levelRange(['upperSecondary'])).toBe('Grades 10–12');
  });
});

describe('preschool and subject templates', () => {
  it('has plenty of English, Math and Science templates, and preschool ones', () => {
    for (const subject of ['English', 'Math', 'Science'] as const) {
      expect(searchTemplates('', 'All', 'all', subject).length).toBeGreaterThanOrEqual(20);
    }
    expect(searchTemplates('', 'All', 'preschool').length).toBeGreaterThanOrEqual(16);
    expect(searchTemplates('fractions', 'All', 'all', 'Math').length).toBeGreaterThanOrEqual(2);
  });

  it('gives preschoolers two big choices', () => {
    const deck = generateDeck({ blueprintId: 'colors-shapes', styleId: 'pastel', level: 'preschool' });
    const quiz = deck.slides.find((s) => s.elements.some((e) => e.name.startsWith('Answer')))!;
    expect(quiz.elements.filter((e) => e.name.startsWith('Answer'))).toHaveLength(2);
  });

  it('picture cards pop in one per click and count-it reveals the number', () => {
    const deck = generateDeck({ blueprintId: 'numbers-1-5', styleId: 'rainbow', level: 'preschool' });
    const countSlide = deck.slides[1];
    expect(countSlide.elements.filter((e) => e.name.startsWith('Item'))).toHaveLength(3);
    const answer = countSlide.elements.find((e) => e.name === 'Answer number')!;
    const steps = countSlide.timeline.filter((s) => s.elementId === answer.id);
    expect(steps.map((s) => [s.effect, s.trigger])).toEqual([['pop', 'onClick'], ['starBurst', 'withPrev']]);

    const shapes = generateDeck({ blueprintId: 'colors-shapes', styleId: 'pastel' });
    const colours = shapes.slides[1];
    expect(colours.elements.filter((e) => e.name.startsWith('Card '))).toHaveLength(6);
    expect(colours.timeline.filter((s) => s.trigger === 'onClick')).toHaveLength(6);
  });

  it('labels preschool decks and formats preschool ranges', () => {
    const deck = generateDeck({ blueprintId: 'circle-time', styleId: 'pastel', level: 'preschool' });
    expect(JSON.stringify(deck.slides[0])).toContain('Pre-K');
    expect(levelRange(['preschool', 'early'])).toBe('Pre-K–K');
    expect(levelRange(['preschool', 'early', 'primary'])).toBe('Pre-K–Grade 3');
    expect(levelRange(['preschool'])).toBe('Preschool');
  });
});

describe('template gallery', () => {
  it('filters by grade level', () => {
    const k = searchTemplates('', 'All', 'early');
    expect(k.length).toBeGreaterThanOrEqual(10);
    expect(k.every((t) => t.levels?.includes('early'))).toBe(true);
    expect(searchTemplates('', 'Teaching', 'upperSecondary').length).toBeGreaterThanOrEqual(10);
    expect(searchTemplates('phonics', 'All').length).toBe(2);
  });

  it('offers many templates across every category, searchable', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(150);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    expect(searchTemplates('pitch', 'All').filter((t) => !t.designId).every((t) => t.blueprintId === 'pitch-deck')).toBe(true);
    expect(searchTemplates('', 'Education').every((t) => t.category === 'Education')).toBe(true);
    expect(searchTemplates('zzzz-nothing', 'All')).toHaveLength(0);
  });
});
