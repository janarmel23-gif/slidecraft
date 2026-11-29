import type { Presentation, Slide, SlideElement, TextStyle } from '../model/types';
import { translateTexts } from './translate';

/**
 * Translating slides while keeping their structure. Text is translated paragraph by paragraph
 * (each bullet on its own), so lists and line breaks stay where they were.
 *
 * Bilingual slides put the translation right under each original paragraph as
 * <p data-tr="id">…</p>; the editor keeps that marker, the renderer styles it, and it can be
 * removed or replaced later.
 */

const parse = (html: string) => {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  return doc.body.firstElementChild as HTMLElement;
};
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const textOf = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim();

/** The original paragraphs of some text HTML (translations left out). */
function originalBlocks(root: HTMLElement): Element[] {
  const ps = Array.from(root.querySelectorAll('p:not([data-tr])'));
  // A list item without a <p> (e.g. from an imported file) counts as one paragraph.
  const bareLis = Array.from(root.querySelectorAll('li')).filter((li) => !li.querySelector(':scope > p'));
  const blocks = [...ps, ...bareLis].filter((b) => textOf(b));
  return blocks.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
}

/** The text of each original paragraph, in order. Plain text with no paragraphs counts as one. */
export function htmlBlocks(html: string | undefined): string[] {
  if (!html) return [];
  const root = parse(html);
  const blocks = originalBlocks(root);
  if (blocks.length) return blocks.map(textOf);
  const plain = textOf(root);
  return plain ? [plain] : [];
}

/** Translations already in the HTML for a language (from a bilingual slide). */
export function existingTranslations(html: string | undefined, lang: string): string[] {
  if (!html) return [];
  return Array.from(parse(html).querySelectorAll(`p[data-tr="${lang}"]`)).map(textOf).filter(Boolean);
}

/** Remove bilingual translations (all languages, or one). */
export function stripTranslations(html: string, lang?: string): string {
  const root = parse(html);
  root.querySelectorAll(lang ? `p[data-tr="${lang}"]` : 'p[data-tr]').forEach((p) => p.remove());
  return root.innerHTML;
}

/** Put each translation under its original paragraph (replacing an older translation into the same language). */
export function addBilingual(html: string, translations: string[], lang: string): string {
  const root = parse(stripTranslations(html, lang));
  const blocks = originalBlocks(root);
  if (!blocks.length) {
    // Plain text with no paragraph: make it one, so the translation goes underneath.
    return translations[0] ? `<p>${root.innerHTML}</p><p data-tr="${lang}">${escapeHtml(translations[0])}</p>` : html;
  }
  blocks.forEach((b, i) => {
    const t = translations[i];
    if (!t) return;
    const p = root.ownerDocument.createElement('p');
    p.setAttribute('data-tr', lang);
    p.textContent = t;
    // Inside a list item the translation stays in the same bullet.
    if (b.tagName === 'LI') b.appendChild(p);
    else b.after(p);
  });
  return root.innerHTML;
}

/** Replace each paragraph's text with its translation (for a translated copy). */
export function replaceWithTranslation(html: string, translations: string[]): string {
  const root = parse(stripTranslations(html));
  const blocks = originalBlocks(root);
  if (!blocks.length) return translations[0] ? `<p>${escapeHtml(translations[0])}</p>` : html;
  blocks.forEach((b, i) => {
    if (translations[i]) b.textContent = translations[i];
  });
  return root.innerHTML;
}

// ------------------------------------------------------------------ Whole slides

/** Translation lines are this much smaller than the original (see .sc-text p[data-tr]). */
const TR_SIZE = 0.78;

/**
 * How much to shrink the text so the original and its translation fit in the box, like
 * PowerPoint's "shrink text on overflow". A rough estimate from average letter widths.
 */
export function bilingualScale(blocks: string[], translations: string[], style: TextStyle, w: number, h: number): number {
  const lh = style.lineHeight || 1.2;
  const height = (fs: number) => {
    const lines = (text: string, size: number) => Math.max(1, Math.ceil((text.length * (size * 0.52 + (style.letterSpacing || 0))) / Math.max(40, w - size)));
    let total = 0;
    blocks.forEach((b, i) => {
      total += lines(b, fs) * fs * lh;
      if (translations[i]) total += lines(translations[i], fs * TR_SIZE) * fs * TR_SIZE * lh;
    });
    return total;
  };
  for (let s = 1; s > 0.45; s -= 0.05) if (height(style.fontSize * s) <= h * 0.95) return Math.round(s * 100) / 100;
  return 0.45;
}

/** Every piece of HTML on a slide that can be translated, with a setter. */
type Slot = { html: string; set: (html: string) => void; style?: TextStyle; w: number; h: number };

function slots(slide: Slide): Slot[] {
  const out: Slot[] = [];
  const visit = (el: SlideElement) => {
    if ((el.type === 'text' || el.type === 'shape') && el.html) {
      out.push({ html: el.html, set: (h) => (el.html = h), style: el.style, w: el.w, h: el.h });
    } else if (el.type === 'table') {
      el.rows.forEach((row) => row.forEach((cell) => cell.html && out.push({ html: cell.html, set: (h) => (cell.html = h), w: el.w, h: el.h })));
    } else if (el.type === 'group' && 'children' in el) {
      (el as unknown as { children: SlideElement[] }).children.forEach(visit);
    }
  };
  slide.elements.forEach(visit);
  return out;
}

export type TranslateMode = 'bilingual' | 'replace';

export interface DeckTranslateOptions {
  from: string;
  to: string;
  mode: TranslateMode;
  /** Slide ids to translate (all when omitted). */
  slideIds?: string[];
  notes: boolean;
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}

/**
 * Translate slides in place (call it on a copy). In bilingual mode boxes keep their size and
 * the text shrinks just enough for both languages to fit.
 */
export async function translateSlides(slides: Slide[], o: DeckTranslateOptions): Promise<void> {
  const chosen = o.slideIds ? slides.filter((s) => o.slideIds!.includes(s.id)) : slides;
  const jobs: { slot: Slot; blocks: string[] }[] = [];
  const noteJobs: { slide: Slide; text: string }[] = [];
  for (const s of chosen) {
    for (const slot of slots(s)) {
      const blocks = htmlBlocks(slot.html);
      if (blocks.length) jobs.push({ slot, blocks });
    }
    const notes = o.mode === 'bilingual' ? s.notes.split(/\n\n— .+ —\n/)[0] : s.notes;
    if (o.notes && notes.trim()) noteJobs.push({ slide: s, text: notes.trim() });
  }
  // Numbers and symbols on their own (badges like "1", "→") are left as they are.
  const hasWords = (t: string) => /\p{L}/u.test(t);
  const all = [...jobs.flatMap((j) => j.blocks), ...noteJobs.map((n) => n.text)].map((t) => (hasWords(t) ? t : ''));
  const translated = await translateTexts(all, o.from, o.to, { signal: o.signal, onProgress: o.onProgress });

  let k = 0;
  for (const j of jobs) {
    const t = translated.slice(k, k + j.blocks.length);
    k += j.blocks.length;
    if (o.mode === 'bilingual') {
      j.slot.set(addBilingual(j.slot.html, t, o.to));
      const st = j.slot.style;
      if (st) {
        const base = st.bilingualBase ?? st.fontSize;
        const scale = bilingualScale(j.blocks, t, { ...st, fontSize: base }, j.slot.w, j.slot.h);
        if (scale < 1) {
          st.bilingualBase = base;
          st.fontSize = Math.max(8, Math.round(base * scale));
        }
      }
    } else j.slot.set(replaceWithTranslation(j.slot.html, t));
  }
  for (const n of noteJobs) {
    const t = translated[k++];
    n.slide.notes = o.mode === 'bilingual' ? `${n.text}\n\n— ${o.to.toUpperCase()} —\n${t}` : t;
  }
}

/** Remove bilingual translations from slides. */
export function removeTranslations(slides: Slide[], slideIds?: string[]) {
  for (const s of slideIds ? slides.filter((x) => slideIds.includes(x.id)) : slides) {
    for (const slot of slots(s)) {
      if (!slot.html.includes('data-tr')) continue;
      slot.set(stripTranslations(slot.html));
      if (slot.style?.bilingualBase) {
        slot.style.fontSize = slot.style.bilingualBase;
        delete slot.style.bilingualBase;
      }
    }
    s.notes = s.notes.split(/\n\n— .+ —\n/)[0];
  }
}

/** The slide's text for subtitles: title first, then the rest top to bottom. */
export function slideSubtitleLines(slide: Slide, source: 'slide' | 'notes'): string[] {
  if (source === 'notes') return slide.notes.split(/\n\n— .+ —\n/)[0].split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const els = [...slide.elements].filter((e) => !e.hidden).sort((a, b) => (a.placeholder === 'title' ? -1 : b.placeholder === 'title' ? 1 : a.y - b.y || a.x - b.x));
  const lines: string[] = [];
  for (const el of els) if ((el.type === 'text' || el.type === 'shape') && el.html) lines.push(...htmlBlocks(el.html));
  return lines.filter((l) => /\p{L}/u.test(l) && !/^\{\{.*\}\}$/.test(l));
}

/** A copy of the deck with every slide translated. */
export async function translatedCopy(deck: Presentation, o: Omit<DeckTranslateOptions, 'mode' | 'slideIds'>, newId: string): Promise<Presentation> {
  const copy = structuredClone(deck);
  await translateSlides(copy.slides, { ...o, mode: 'replace' });
  const now = Date.now();
  return { ...copy, id: newId, title: `${deck.title} (${o.to.toUpperCase()})`, createdAt: now, updatedAt: now, drive: undefined };
}
