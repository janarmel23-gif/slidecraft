import { describe, expect, it } from 'vitest';
import { createPresentation, createShape, createText, DEFAULT_THEME } from '../../model/factories';
import { createChart, createPageNumber, createStickyNote, createTable } from '../../model/objectFactories';
import { htmlText, alignPositions, applyBrandToDeck, applyStyle, extractStyle, findInDeck, replaceInDeck, replaceInHtml, resizeDeck } from './logic';

const deckWith = (...els: ReturnType<typeof createText>[]) => {
  const d = createPresentation();
  d.slides[0].elements = els;
  return d;
};

describe('find & replace', () => {
  it('replaces only text, never tags or attributes', () => {
    const r = replaceInHtml('<p class="cat">cat <strong>Cat</strong></p>', 'cat', 'dog');
    expect(r.count).toBe(2);
    expect(r.html).toBe('<p class="cat">dog <strong>dog</strong></p>');
  });
  it('keeps list items apart in plain text', () => {
    expect(htmlText('<ul><li><p>One</p></li><li><p>Two</p></li></ul>')).toBe('One Two');
  });
  it('respects match case', () => {
    expect(replaceInHtml('<p>Cat cat</p>', 'cat', 'dog', true).html).toBe('<p>Cat dog</p>');
  });
  it('finds and replaces across the deck', () => {
    const d = deckWith(createText(DEFAULT_THEME, { html: '<p>Photosynthesis is fun</p>' }));
    expect(findInDeck(d, 'photo')).toHaveLength(1);
    expect(replaceInDeck(d, 'fun', 'amazing')).toBe(1);
    expect((d.slides[0].elements[0] as { html: string }).html).toContain('amazing');
  });
});

describe('align & distribute', () => {
  const els = [
    { id: 'a', x: 0, y: 0, w: 100, h: 50 },
    { id: 'b', x: 300, y: 100, w: 100, h: 50 },
    { id: 'c', x: 900, y: 200, w: 100, h: 50 },
  ];
  it('aligns a single element to the page', () => {
    expect(alignPositions([els[0]], 'center', { w: 1000, h: 500 }).a).toEqual({ x: 450, y: 0 });
  });
  it('aligns several to the selection box', () => {
    const out = alignPositions(els, 'right', { w: 1920, h: 1080 });
    expect(out.a.x).toBe(900);
    expect(out.b.x).toBe(900);
  });
  it('distributes evenly', () => {
    const out = alignPositions(els, 'distributeH', { w: 1920, h: 1080 });
    expect(out.b.x).toBe(450);
  });
});

describe('copy style', () => {
  it('copies fill and text style between shapes', () => {
    const src = createShape(DEFAULT_THEME, 'rect', { fill: '#ff0000', strokeWidth: 4 });
    const dst = createShape(DEFAULT_THEME, 'ellipse');
    applyStyle(dst, extractStyle(src));
    expect(dst.fill).toBe('#ff0000');
    expect(dst.strokeWidth).toBe(4);
    expect(dst.shape).toBe('ellipse');
  });
});

describe('magic resize', () => {
  const resized = () => {
    const d = createPresentation();
    d.slides[0].elements = [
      createText(DEFAULT_THEME, { x: 160, y: 90, w: 1600, h: 900, style: { fontSize: 40 } }),
      createShape(DEFAULT_THEME, 'rect', { x: 0, y: 0, w: 1920, h: 40 }),
      createShape(DEFAULT_THEME, 'rect', { x: 1800, y: 980, w: 120, h: 100 }),
    ];
    return { d, out: resizeDeck(d, { w: 1080, h: 1080 }) };
  };
  it('scales content uniformly and keeps its relative position', () => {
    const { d, out } = resized();
    const el = out.slides[0].elements[0] as ReturnType<typeof createText>;
    expect(out.size).toEqual({ w: 1080, h: 1080 });
    expect(el.w).toBe(900);
    expect(el.h).toBeCloseTo(506.3, 0);
    expect(el.x).toBe(90);
    expect(el.y).toBeCloseTo(286.9, 0);
    expect(el.style.fontSize).toBe(23);
    expect(d.size.w).toBe(1920); // original untouched
  });
  it('stretches full-bleed bars and pins edge pieces', () => {
    const [, bar, corner] = resized().out.slides[0].elements;
    expect([bar.x, bar.y, bar.w]).toEqual([0, 0, 1080]);
    expect(corner.x + corner.w).toBeCloseTo(1080, 0);
    expect(corner.y + corner.h).toBeCloseTo(1080, 0);
  });
});

describe('brand kit', () => {
  it('swaps theme accents and fonts everywhere', () => {
    const shape = createShape(DEFAULT_THEME, 'rect');
    const d = createPresentation();
    d.slides[0].elements = [shape, createText(DEFAULT_THEME)];
    applyBrandToDeck(d, { colors: ['#123456'], headingFont: 'Poppins', bodyFont: 'Lato' });
    expect((d.slides[0].elements[0] as typeof shape).fill).toBe('#123456');
    expect(d.theme.colors.accent1).toBe('#123456');
    expect(d.theme.fonts).toEqual({ heading: 'Poppins', body: 'Lato' });
    expect((d.slides[0].elements[1] as ReturnType<typeof createText>).style.fontFamily).toBe('Lato');
  });
});

describe('object factories', () => {
  const size = { w: 1920, h: 1080 };
  it('creates tables, charts, sticky notes and page numbers on the slide', () => {
    const t = createTable(DEFAULT_THEME, size, 4, 3);
    expect(t.rows).toHaveLength(4);
    expect(t.rows[0]).toHaveLength(3);
    const ch = createChart(DEFAULT_THEME, size, 'bar');
    expect(ch.series.length).toBeGreaterThan(0);
    expect(ch.series[0].values).toHaveLength(ch.labels.length);
    for (const el of [t, ch, createStickyNote(DEFAULT_THEME, size), createPageNumber(DEFAULT_THEME, size, true)]) {
      expect(el.x).toBeGreaterThanOrEqual(0);
      expect(el.x + el.w).toBeLessThanOrEqual(size.w);
      expect(el.y + el.h).toBeLessThanOrEqual(size.h);
    }
  });
});
