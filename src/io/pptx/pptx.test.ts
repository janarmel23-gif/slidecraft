import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { exportPptx, htmlToRuns, transitionXml } from './exportPptx';
import { importPptx } from './importPptx';
import { generateDeck } from '../../templates/generator';
import { createPresentation, createShape, createText } from '../../model/factories';
import type { ChartElement, Presentation, TableElement, TextElement } from '../../model/types';
import { createChart, createPageNumber, createTable } from '../../model/objectFactories';

const noImages = async () => 'asset:test';
const plainText = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

async function roundTrip(deck: Presentation) {
  const { blob, warnings } = await exportPptx(deck);
  const { deck: back, warnings: importWarnings } = await importPptx(blob, { saveImage: noImages, title: deck.title });
  return { blob, back, warnings, importWarnings };
}

describe('htmlToRuns', () => {
  it('turns paragraphs, marks and lists into runs with line breaks and bullets', () => {
    const runs = htmlToRuns('<p>Hello <strong>bold</strong></p><ul><li><p>One</p></li><li><p>Two</p></li></ul><ol><li><p>First</p></li></ol>');
    expect(runs.map((r) => r.text)).toEqual(['Hello ', 'bold', 'One', 'Two', 'First']);
    expect(runs[1].options?.bold).toBe(true);
    expect(runs[1].options?.breakLine).toBe(true);
    expect(runs[2].options?.bullet).toBe(true);
    expect(runs[4].options?.bullet).toEqual({ type: 'number' });
    expect(runs[4].options?.breakLine).toBeUndefined();
  });
});

describe('transition XML', () => {
  it('maps transitions and auto-advance to OOXML', () => {
    expect(transitionXml({ kind: 'push', durationMs: 800, direction: 'right' })?.xml).toBe('<p:transition spd="med"><p:push dir="l"/></p:transition>');
    expect(transitionXml({ kind: 'none', durationMs: 0 }, 5000)?.xml).toBe('<p:transition spd="fast" advTm="5000"></p:transition>');
    expect(transitionXml({ kind: 'cube', durationMs: 1000 })?.approximated).toBe(true);
    expect(transitionXml({ kind: 'none', durationMs: 0 })).toBeNull();
  });
});

describe('PowerPoint export → import round trip', () => {
  it('keeps slides, size, text, positions, notes, hidden slides and transitions', async () => {
    const deck = createPresentation({ title: 'Round trip' });
    const s0 = deck.slides[0];
    const title = s0.elements.find((e) => e.placeholder === 'title') as TextElement;
    title.html = '<p>Quarterly <em>Review</em></p>';
    s0.notes = 'Say hello\nThen begin';
    const box = createText(deck.theme, { html: '<ul><li><p>Alpha</p></li><li><p>Beta</p></li></ul>', x: 300, y: 600, w: 900, h: 200 });
    const star = createShape(deck.theme, 'star5', { x: 1400, y: 300, w: 300, h: 300, fill: '#ff0000', stroke: '#000000', strokeWidth: 4 });
    s0.elements.push(box, star);
    deck.slides.push({
      ...structuredClone(s0),
      id: 'second',
      elements: [],
      hidden: true,
      transition: { kind: 'push', durationMs: 800, direction: 'right' },
      advance: { onClick: true, afterMs: 4000 },
      notes: '',
    });

    const { blob, back } = await roundTrip(deck);
    expect(blob.size).toBeGreaterThan(1000);

    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    expect(zip.file('ppt/slides/slide2.xml')).toBeTruthy();
    expect(await zip.file('ppt/slides/slide2.xml')!.async('string')).toContain('<p:push dir="l"/>');

    expect(back.size).toEqual(deck.size);
    expect(back.slides).toHaveLength(2);
    const [b0, b1] = back.slides;
    const texts = b0.elements.filter((e): e is TextElement => e.type === 'text');
    const titleBack = texts.find((t) => plainText(t.html).includes('Quarterly Review'));
    expect(titleBack).toBeTruthy();
    expect(titleBack!.html).toContain('<em>Review</em>');
    expect(Math.abs(titleBack!.x - title.x)).toBeLessThan(2);
    expect(Math.abs(titleBack!.style.fontSize - title.style.fontSize)).toBeLessThan(2);

    const list = texts.find((t) => plainText(t.html).includes('Alpha'));
    expect(list?.html).toContain('<ul>');

    const starBack = b0.elements.find((e) => e.type === 'shape' && e.shape === 'star5');
    expect(starBack).toMatchObject({ fill: '#ff0000', x: 1400, y: 300, w: 300, h: 300 });

    expect(b0.notes).toBe('Say hello\nThen begin');
    expect(b1.hidden).toBe(true);
    expect(b1.transition).toMatchObject({ kind: 'push', direction: 'right' });
    expect(b1.advance.afterMs).toBe(4000);
  });

  it('exports and re-imports every slide of a generated teaching deck', async () => {
    const deck = generateDeck({ blueprintId: 'interactive-lesson', styleId: 'chalkboard', animate: true });
    const { back, warnings } = await roundTrip(deck);
    expect(back.slides).toHaveLength(deck.slides.length);
    expect(warnings.some((w) => w.includes('Animations'))).toBe(true);
    // Every slide keeps its main text.
    deck.slides.forEach((s, i) => {
      const before = s.elements.filter((e): e is TextElement => e.type === 'text').map((t) => plainText(t.html)).filter(Boolean);
      const after = back.slides[i].elements.flatMap((e) => ('html' in e && e.html ? [plainText(e.html)] : []));
      for (const t of before.slice(0, 2)) expect(after.some((a) => a.includes(t.slice(0, 12)))).toBe(true);
    });
    // Dissolve transitions survive.
    expect(back.slides[1].transition.kind).toBe('dissolve');
  });

  it('writes gradient backgrounds as native PowerPoint gradients and reads them back', async () => {
    const deck = createPresentation();
    deck.slides[0].background = { kind: 'gradient', angle: 135, stops: [{ offset: 0, color: '#7c3aed' }, { offset: 1, color: '#06b6d4' }] };
    const { blob, back } = await roundTrip(deck);
    const xml = await (await JSZip.loadAsync(await blob.arrayBuffer())).file('ppt/slides/slide1.xml')!.async('string');
    expect(xml).toContain('<a:gradFill');
    expect(xml).toContain('<a:lin ang="2700000"');
    expect(back.slides[0].background).toEqual({ kind: 'gradient', angle: 135, stops: [{ offset: 0, color: '#7c3aed' }, { offset: 1, color: '#06b6d4' }] });
  });

  it('exports tables, charts and page numbers and re-imports tables as editable tables', async () => {
    const deck = createPresentation({ title: 'Objects' });
    const table = createTable(deck.theme, deck.size, 3, 3);
    table.rows[0][0].html = '<p>Planet</p>';
    table.rows[1][2].html = '<p>Mars</p>';
    const chart = createChart(deck.theme, deck.size, 'bar');
    deck.slides[0].elements = [table, chart, createPageNumber(deck.theme, deck.size, true)];
    deck.slides.push({ ...structuredClone(deck.slides[0]), id: 'two' });
    const { blob, back } = await roundTrip(deck);
    const zip = await JSZip.loadAsync(blob);
    expect(Object.keys(zip.files).some((f) => f.startsWith('ppt/charts/chart'))).toBe(true);
    const imported = back.slides[0].elements.find((e): e is TableElement => e.type === 'table');
    expect(imported).toBeDefined();
    expect(imported!.rows).toHaveLength(3);
    expect(plainText(imported!.rows[0][0].html)).toBe('Planet');
    expect(plainText(imported!.rows[1][2].html)).toBe('Mars');
    const ch = back.slides[0].elements.find((e): e is ChartElement => e.type === 'chart');
    expect(ch?.chartType).toBe('bar');
    expect(ch?.labels).toEqual(chart.labels);
    expect(ch?.series.map((x) => x.values)).toEqual(chart.series.map((x) => x.values));
    expect(ch?.series[0].name).toBe(chart.series[0].name);
    // Page-number tokens become the real numbers on each slide.
    const pageText = (i: number) => back.slides[i].elements.flatMap((e) => ('html' in e && e.html ? [plainText(e.html)] : []));
    expect(pageText(0)).toContain('1 / 2');
    expect(pageText(1)).toContain('2 / 2');
  });

  it('rejects files that are not PowerPoint', async () => {
    await expect(importPptx(new Blob(['hello']), { saveImage: noImages })).rejects.toThrow(/not a valid PowerPoint/);
  });
});
