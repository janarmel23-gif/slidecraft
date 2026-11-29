import { describe, expect, it } from 'vitest';
import { createPresentation, createText, DEFAULT_THEME, uid } from '../../model/factories';
import { changeCase, changeCaseInHtml, clearFormattingInHtml } from '../canvas/textMarks';
import { checkAccessibility, contrastRatio, dateFormats, normalizeUrl } from './InsertMenu';
import { htmlToRuns } from '../../io/pptx/exportPptx';
import type { ImageElement } from '../../model/types';

describe('Change case', () => {
  it('handles every PowerPoint mode', () => {
    expect(changeCase('hello WORLD. again', 'sentence')).toBe('Hello world. Again');
    expect(changeCase('Hello World', 'lower')).toBe('hello world');
    expect(changeCase('Hello World', 'upper')).toBe('HELLO WORLD');
    expect(changeCase('the quick-brown fox', 'title')).toBe('The Quick-Brown Fox');
    expect(changeCase('Hello', 'toggle')).toBe('hELLO');
  });
  it('keeps formatting tags when changing a whole box', () => {
    expect(changeCaseInHtml('<p>hello <strong>big</strong> world</p>', 'upper')).toBe('<p>HELLO <strong>BIG</strong> WORLD</p>');
    // A word split across bold and plain text is still one word.
    expect(changeCaseInHtml('<p><strong>he</strong>llo there</p>', 'title')).toBe('<p><strong>He</strong>llo There</p>');
  });
  it('clears character formatting but keeps lists and links', () => {
    const out = clearFormattingInHtml('<ul><li><p><strong>a</strong> <mark style="background-color: #ff0">b</mark> <a href="https://x.org">c</a></p></li></ul>');
    expect(out).toBe('<ul><li><p>a b <a href="https://x.org">c</a></p></li></ul>');
  });
});

describe('Links', () => {
  it('adds https:// and mailto:, and refuses unsafe schemes', () => {
    expect(normalizeUrl('example.com')).toBe('https://example.com');
    expect(normalizeUrl('https://a.b/c')).toBe('https://a.b/c');
    expect(normalizeUrl('me@example.com')).toBe('mailto:me@example.com');
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('data:text/html,hi')).toBeNull();
    expect(normalizeUrl('  ')).toBeNull();
  });
});

describe('Date & time', () => {
  it('offers several distinct formats including ISO', () => {
    const f = dateFormats(new Date(2026, 10, 29, 20, 44), 'en-US');
    expect(f).toContain('2026-11-29');
    expect(f).toContain('11/29/26');
    expect(new Set(f).size).toBe(f.length);
  });
});

describe('Accessibility checker', () => {
  it('measures contrast like WCAG', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#ffffff')!).toBeLessThan(4.5);
    expect(contrastRatio('red', '#fff')).toBeNull();
  });

  it('finds missing alt text, missing titles and low contrast', () => {
    const deck = createPresentation({ title: 'A11y' });
    const slide = deck.slides[0];
    slide.background = { kind: 'solid', color: '#ffffff' };
    slide.elements = [
      createText(DEFAULT_THEME, { placeholder: 'title', html: '<p>Welcome</p>', style: { color: '#111111' } }),
      createText(DEFAULT_THEME, { name: 'Faint', html: '<p>Pale words</p>', style: { color: '#dddddd', fontSize: 24 } }),
      { id: uid(), name: 'Photo', type: 'image', src: 'https://x/y.png', x: 0, y: 0, w: 10, h: 10, rotation: 0, opacity: 1 } satisfies ImageElement,
    ];
    const issues = checkAccessibility(deck);
    expect(issues.map((i) => i.kind).sort()).toEqual(['alt', 'contrast']);

    (slide.elements[2] as ImageElement).alt = 'A photo of the class';
    slide.elements[0] = createText(DEFAULT_THEME, { placeholder: 'title', html: '' });
    expect(checkAccessibility(deck).map((i) => i.kind).sort()).toEqual(['contrast', 'title']);
  });
});

describe('PowerPoint export of new text formatting', () => {
  it('writes superscript, subscript and highlight runs', () => {
    const runs = htmlToRuns('<p>E=mc<sup>2</sup> H<sub>2</sub>O <mark style="background-color: rgb(254, 240, 138)">key</mark></p>');
    const opts = (t: string) => runs.find((r) => r.text === t)?.options as Record<string, unknown>;
    expect(opts('2')).toMatchObject({ superscript: true });
    expect(runs.filter((r) => r.text === '2')[1].options).toMatchObject({ subscript: true });
    expect(opts('key')).toMatchObject({ highlight: 'FEF08A' });
  });
});
