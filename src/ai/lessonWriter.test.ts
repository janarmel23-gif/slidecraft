import { describe, expect, it } from 'vitest';
import { mergeLesson, type AiSlide } from './lessonWriter';
import { BLUEPRINTS } from '../templates/blueprints';
import { pickSlides, generateDeck } from '../templates/generator';
import type { SlideSpec } from '../templates/blueprints';

const quiz: SlideSpec = { kind: 'quiz', title: 'Quick check', question: 'Q?', options: ['A', 'B', 'C', 'D'], answer: 2, explanation: 'Why' };
const vocab: SlideSpec = { kind: 'vocab', title: 'Key words', words: [{ term: 'a', meaning: 'x' }, { term: 'b', meaning: 'y' }] };

describe('AI lesson merge', () => {
  it('lays AI text over templates and keeps notes', () => {
    const ai: AiSlide[] = [
      { kind: 'quiz', notes: 'Ask the class first.', title: 'Water check', question: 'What makes clouds?', options: ['Rocks', 'Condensation', 'Wind', 'Sand'], answer: 1, explanation: 'Vapour cools into droplets.' },
      { kind: 'vocab', notes: '', words: [{ term: 'Evaporation', meaning: 'Water turning into vapour' }, { term: 'Condensation', meaning: 'Vapour turning into droplets' }] },
    ];
    const { specs, notes } = mergeLesson([quiz, vocab], ai);
    expect(specs[0]).toMatchObject({ kind: 'quiz', question: 'What makes clouds?', answer: 1 });
    expect((specs[1] as Extract<SlideSpec, { kind: 'vocab' }>).words[0].term).toBe('Evaporation');
    expect(notes).toEqual(['Ask the class first.', '']);
  });

  it('never breaks a layout: wrong lengths, bad answers and missing slides fall back to the template', () => {
    const ai: AiSlide[] = [{ kind: 'quiz', notes: 'n', options: ['Only one'], answer: 7, question: '  ' }];
    const { specs } = mergeLesson([quiz, vocab], ai);
    const q = specs[0] as Extract<SlideSpec, { kind: 'quiz' }>;
    expect(q.options).toEqual(['Only one', 'B', 'C', 'D']); // same length as the template
    expect(q.answer).toBe(2); // out-of-range answer ignored
    expect(q.question).toBe('Q?'); // blank text ignored
    expect(specs[1]).toEqual(vocab); // missing slide keeps the template
  });

  it('builds a full deck from merged content for every blueprint', () => {
    for (const bp of BLUEPRINTS.slice(0, 12)) {
      const tpl = pickSlides(bp);
      const ai = tpl.map((s) => ({ kind: s.kind, notes: `Notes for ${s.kind}`, title: 'AI title' }) as AiSlide);
      const { specs, notes } = mergeLesson(tpl, ai);
      const deck = generateDeck({ blueprintId: bp.id, styleId: 'aurora', specs, notes });
      expect(deck.slides).toHaveLength(tpl.length);
      expect(deck.slides[0].notes).toBe(`Notes for ${tpl[0].kind}`);
    }
  });
});
