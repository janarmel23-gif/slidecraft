import { describe, expect, it } from 'vitest';
import { DESIGNS, buildDesign } from './catalog';
import { FORMATS, FORMAT_GROUPS, getFormat } from './formats';
import { STYLES } from '../styles';
import { ALL_TEMPLATES, DESIGN_TEMPLATES, pageCount, searchTemplates } from '../gallery';
import { highlightCode } from './builder';
import type { SlideElement } from '../../model/types';

const numeric = (el: SlideElement) => [el.x, el.y, el.w, el.h, el.rotation].every(Number.isFinite);

describe('design templates', () => {
  it('has unique ids and a real format for every template', () => {
    const ids = DESIGNS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of DESIGNS) expect(FORMATS.some((f) => f.id === d.format), d.id).toBe(true);
  });

  it('covers every design type', () => {
    for (const g of FORMAT_GROUPS) expect(DESIGNS.some((d) => d.group === g.id), g.id).toBe(true);
    expect(DESIGN_TEMPLATES.length).toBeGreaterThanOrEqual(130);
  });

  it('builds every design in every style with all elements on the page', { timeout: 60000 }, () => {
    for (const d of DESIGNS) {
      for (const s of STYLES) {
        const deck = buildDesign(d.id, s.id);
        const fmt = getFormat(d.format);
        expect(deck.size, d.id).toEqual({ w: fmt.w, h: fmt.h });
        expect(deck.slides.length, d.id).toBeGreaterThan(0);
        for (const slide of deck.slides) {
          expect(slide.elements.length, d.id).toBeGreaterThan(0);
          for (const el of slide.elements) {
            expect(numeric(el), `${d.id}/${el.name}`).toBe(true);
            expect(el.w, `${d.id}/${el.name} width`).toBeGreaterThan(0);
            // Unrotated content stays on the page (decor blobs may bleed off the edges).
            if (!el.name.startsWith('Decor') && el.rotation === 0 && el.type !== 'line') {
              expect(el.x, `${d.id}/${el.name} x`).toBeGreaterThanOrEqual(-2);
              expect(el.y, `${d.id}/${el.name} y`).toBeGreaterThanOrEqual(-2);
              expect(el.x + el.w, `${d.id}/${el.name} right`).toBeLessThanOrEqual(fmt.w + 2);
              expect(el.y + el.h, `${d.id}/${el.name} bottom`).toBeLessThanOrEqual(fmt.h + 2);
            }
            if (el.type === 'text') expect(el.style.fontSize, `${d.id}/${el.name} font`).toBeGreaterThanOrEqual(8);
          }
        }
      }
    }
  });

  it('gives video templates timings and transitions', () => {
    for (const d of DESIGNS.filter((x) => x.video)) {
      const deck = buildDesign(d.id, d.styles[0]);
      expect(deck.slides.every((s) => (s.advance.afterMs ?? 0) > 0), d.id).toBe(true);
      expect(deck.slides.every((s) => s.timeline.length > 0), d.id).toBe(true);
    }
  });

  it('rebuilds at another size for inserting into an open deck', () => {
    const deck = buildDesign('flash-sale', 'aurora', { size: { w: 1920, h: 1080 } });
    for (const el of deck.slides[0].elements) if (!el.name.startsWith('Decor')) expect(el.x + el.w).toBeLessThanOrEqual(1922);
  });

  it('is searchable by design type, format and words', () => {
    expect(searchTemplates('', 'All', 'all', 'all', 'Print').every((t) => t.group === 'Print')).toBe(true);
    expect(searchTemplates('', 'All', 'all', 'all', 'Social Media', 'story').every((t) => t.formatId === 'story')).toBe(true);
    expect(searchTemplates('resume', 'All').some((t) => t.designId === 'resume-modern')).toBe(true);
    expect(searchTemplates('', 'All', 'all', 'all', 'Presentation').length).toBeGreaterThan(150);
    expect(ALL_TEMPLATES.length).toBeGreaterThanOrEqual(298); // 160 decks + 138 designs
    const tips = DESIGN_TEMPLATES.find((t) => t.designId === 'tips-carousel')!;
    expect(pageCount(tips)).toBe(4);
  });

  it('highlights code', () => {
    const html = highlightCode('const x = "hi"; // note', true);
    expect(html).toContain('color:#c792ea">const');
    expect(html).toContain('&quot;hi&quot;');
    expect(html).toContain('// note');
  });
});
