import { beforeAll, describe, expect, it } from 'vitest';
import { createPresentation, createText, DEFAULT_THEME } from '../model/factories';
import { addBilingual, existingTranslations, htmlBlocks, removeTranslations, replaceWithTranslation, slideSubtitleLines, stripTranslations, translatedCopy, translateSlides } from './translateDeck';
import { translateTexts } from './translate';
import { translateUi } from '../i18n/uiLanguage';

// A stand-in for the browser's built-in Translator: "Hello" → "[id] Hello".
beforeAll(() => {
  (globalThis as unknown as { Translator: unknown }).Translator = {
    availability: async () => 'available',
    create: async ({ targetLanguage }: { targetLanguage: string }) => ({ translate: async (t: string) => `[${targetLanguage}] ${t}` }),
  };
});

describe('slide text structure', () => {
  const html = '<p><strong>Plants</strong> need light</p><ul><li><p>Water</p></li><li><p>Sun</p></li></ul>';

  it('reads each paragraph and bullet', () => {
    expect(htmlBlocks(html)).toEqual(['Plants need light', 'Water', 'Sun']);
    expect(htmlBlocks('just text')).toEqual(['just text']);
    expect(addBilingual('Learning goals', ['Tujuan belajar'], 'id')).toBe('<p>Learning goals</p><p data-tr="id">Tujuan belajar</p>');
    expect(htmlBlocks('')).toEqual([]);
  });

  it('adds translations under each line, keeping bullets together', () => {
    const out = addBilingual(html, ['Tanaman butuh cahaya', 'Air', 'Matahari'], 'id');
    expect(out).toBe(
      '<p><strong>Plants</strong> need light</p><p data-tr="id">Tanaman butuh cahaya</p><ul><li><p>Water</p><p data-tr="id">Air</p></li><li><p>Sun</p><p data-tr="id">Matahari</p></li></ul>',
    );
    // Translations are not read as original text, and translating again replaces them.
    expect(htmlBlocks(out)).toEqual(['Plants need light', 'Water', 'Sun']);
    expect(existingTranslations(out, 'id')).toEqual(['Tanaman butuh cahaya', 'Air', 'Matahari']);
    expect(existingTranslations(addBilingual(out, ['A', 'B', 'C'], 'id'), 'id')).toEqual(['A', 'B', 'C']);
    expect(stripTranslations(out)).toBe(html);
  });

  it('replaces text for a translated copy', () => {
    expect(replaceWithTranslation(html, ['X', 'Y', 'Z'])).toBe('<p>X</p><ul><li><p>Y</p></li><li><p>Z</p></li></ul>');
  });
});

describe('translating slides', () => {
  it('uses the browser translator and caches results', async () => {
    expect(await translateTexts(['Hello', '', 'Hello'], 'en', 'id')).toEqual(['[id] Hello', '', '[id] Hello']);
  });

  it('makes bilingual slides with notes, and removes them again', async () => {
    const deck = createPresentation({ title: 'Science' });
    const s = deck.slides[0];
    s.elements = [createText(DEFAULT_THEME, { placeholder: 'title', html: '<p>Plants</p>', w: 800, h: 60, style: { fontSize: 40 } })];
    s.notes = 'Ask the class.';
    s.elements.push(createText(DEFAULT_THEME, { name: 'Badge', html: '<p>1</p>' }));
    await translateSlides(deck.slides, { from: 'en', to: 'id', mode: 'bilingual', notes: true });
    const el = s.elements[0] as { html: string; h: number; style: { fontSize: number; bilingualBase?: number } };
    expect(el.html).toBe('<p>Plants</p><p data-tr="id">[id] Plants</p>');
    // The box keeps its size; the text shrinks so both lines fit.
    expect(el.h).toBe(60);
    expect(el.style.fontSize).toBeLessThan(40);
    expect(el.style.bilingualBase).toBe(40);
    expect(s.notes).toBe('Ask the class.\n\n— ID —\n[id] Ask the class.');
    expect(slideSubtitleLines(s, 'slide')).toEqual(['Plants']);
    expect(slideSubtitleLines(s, 'notes')).toEqual(['Ask the class.']);

    removeTranslations(deck.slides);
    expect(el.html).toBe('<p>Plants</p>');
    expect(el.style.fontSize).toBe(40);
    expect(el.style.bilingualBase).toBeUndefined();
    expect(s.notes).toBe('Ask the class.');
  });

  it('makes a translated copy without changing the original', async () => {
    const deck = createPresentation({ title: 'Science' });
    deck.slides[0].elements = [createText(DEFAULT_THEME, { html: '<p>Sun</p>' })];
    const copy = await translatedCopy(deck, { from: 'en', to: 'id', notes: false }, 'copy1');
    expect(copy.id).toBe('copy1');
    expect(copy.title).toBe('Science (ID)');
    expect((copy.slides[0].elements[0] as { html: string }).html).toBe('<p>[id] Sun</p>');
    expect((deck.slides[0].elements[0] as { html: string }).html).toBe('<p>Sun</p>');
  });
});

describe('app interface in Bahasa Indonesia', () => {
  it('translates menu text and keeps spacing', () => {
    expect(translateUi('Insert', 'id')).toBe('Sisipkan');
    expect(translateUi('  Cancel ', 'id')).toBe('  Batal ');
    expect(translateUi('Slide 3 of 10', 'id')).toBe('Slide 3 dari 10');
    expect(translateUi('Insert', 'en')).toBeNull();
    expect(translateUi('42', 'id')).toBeNull();
  });
});
