import type { SlideSpec } from '../../templates/blueprints';
import { mergeLesson, type AiSlide, type LessonRequest } from '../lessonWriter';
import { extractJson, generate, type EngineId } from './engine';

// ------------------------------------------------------------------ Lesson writing
const SKIP = new Set(['kind', 'minutes', 'reveal', 'number']);

/** A JSON schema with exactly the template's shape (same keys, same list lengths) plus notes. */
export function schemaFromTemplate(tpl: SlideSpec): object {
  const of = (v: unknown, key = ''): object => {
    if (Array.isArray(v)) return { type: 'array', items: of(v[0]), minItems: v.length, maxItems: v.length };
    if (v && typeof v === 'object') {
      const entries = Object.entries(v).filter(([k]) => !SKIP.has(k));
      return { type: 'object', properties: Object.fromEntries(entries.map(([k, x]) => [k, of(x, k)])), required: entries.map(([k]) => k), additionalProperties: false };
    }
    if (typeof v === 'number') {
      if (key === 'answer' && tpl.kind === 'quiz') return { type: 'integer', minimum: 0, maximum: tpl.options.length - 1 };
      if (key === 'count') return { type: 'integer', minimum: 1, maximum: 12 };
      return Number.isInteger(v) ? { type: 'integer' } : { type: 'number' };
    }
    return { type: 'string' };
  };
  const base = of(tpl) as { properties: Record<string, object>; required: string[] };
  base.properties.notes = { type: 'string' };
  base.required.push('notes');
  return base;
}

const LESSON_SYSTEM =
  'You write short, accurate slide content for teachers and presenters. Use simple words that fit the audience. Never invent statistics. Answer with valid JSON only.';

/**
 * Write a deck slide by slide with the built-in model (small models do best with one slide at
 * a time). Anything missing or malformed keeps the template text, so the layout always works.
 */
export async function writeLessonLocal(
  req: LessonRequest,
  engine: EngineId,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<{ specs: SlideSpec[]; notes: string[] }> {
  const slides: AiSlide[] = [];
  const titles: string[] = [];
  for (let i = 0; i < req.specs.length; i++) {
    onProgress?.(i, req.specs.length);
    const tpl = req.specs[i];
    const prompt = [
      `Topic: ${req.topic}`,
      req.audience && `Audience: ${req.audience}`,
      `Language: ${req.language || 'English'} (write every text in this language)`,
      req.instructions && `Teacher's request: ${req.instructions}`,
      titles.length ? `Earlier slides: ${titles.join(' | ')} (do not repeat them)` : '',
      '',
      `Slide ${i + 1} of ${req.specs.length}, type "${tpl.kind}". Rewrite this template with real content about the topic.`,
      'Keep the same keys and the same number of list items. Titles: at most 6 words. List items: at most 12 words.',
      tpl.kind === 'quiz' ? 'Exactly one option is correct; "answer" is its 0-based index.' : '',
      'Add "notes": two sentences the presenter can say.',
      `Template: ${JSON.stringify(Object.fromEntries(Object.entries(tpl).filter(([k]) => !SKIP.has(k))))}`,
    ]
      .filter((l): l is string => typeof l === 'string')
      .join('\n');
    let parsed: Record<string, unknown> | null;
    try {
      const text = await generate({ system: LESSON_SYSTEM, prompt, schema: schemaFromTemplate(tpl), maxTokens: 450, signal }, engine);
      parsed = extractJson<Record<string, unknown>>(text);
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      parsed = null; // a failed slide keeps the template text
    }
    const slide = { ...(parsed ?? {}), kind: tpl.kind, notes: typeof parsed?.notes === 'string' ? parsed.notes : '' } as AiSlide;
    slides.push(slide);
    if (typeof slide.title === 'string') titles.push(slide.title);
  }
  onProgress?.(req.specs.length, req.specs.length);
  return mergeLesson(req.specs, slides);
}

// ------------------------------------------------------------------ Magic Write
export type WriteMode = 'improve' | 'shorter' | 'longer' | 'simpler' | 'grammar' | 'formal' | 'fun' | 'bullets' | 'translate';

const MODE_PROMPT: Record<WriteMode, string> = {
  improve: 'Rewrite this slide text so it is clearer and more engaging. Keep the meaning and about the same length.',
  shorter: 'Make this slide text much shorter (about half). Keep the key idea.',
  longer: 'Expand this slide text with one or two more helpful details. Keep it suitable for a slide.',
  simpler: 'Rewrite this text so a 9-year-old understands it. Short sentences, simple words.',
  grammar: 'Fix spelling, grammar and punctuation. Change nothing else.',
  formal: 'Rewrite this text in a professional, formal tone.',
  fun: 'Rewrite this text in a fun, friendly tone for students. You may add one fitting emoji.',
  bullets: 'Turn this text into 3 to 5 short bullet points. One bullet per line, no symbols at the start.',
  translate: 'Translate this text into {lang}. Keep the line breaks.',
};

/** Clean the chatter small models add around an answer. */
export function cleanReply(text: string): string {
  let t = text.trim();
  t = t.replace(/^(sure|certainly|of course|okay|ok)[!,.]?\s*/i, '');
  const intro = /^(here('|’)s|here is|here are)[^\n]*:\s*\n/i;
  if (intro.test(t)) t = t.replace(intro, '');
  t = t.replace(/^["“”']+|["“”']+$/g, '').trim();
  return t
    .split('\n')
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
    .filter(Boolean)
    .join('\n');
}

export async function magicWrite(text: string, mode: WriteMode, engine: EngineId, opts: { language?: string; signal?: AbortSignal } = {}): Promise<string> {
  const instruction = MODE_PROMPT[mode].replace('{lang}', opts.language || 'English');
  const out = await generate(
    {
      system: 'You edit text for presentation slides. Reply with the edited text only: no introduction, no quotes, no explanation.',
      prompt: `${instruction}\n\nText:\n${text}`,
      maxTokens: Math.min(600, 80 + text.length),
      signal: opts.signal,
    },
    engine,
  );
  return cleanReply(out);
}

/** The prompt for speaker notes; a custom instruction replaces the default "3 sentences + a question". */
export function speakerNotesPrompt(slideText: string, deckTitle: string, custom?: string): string {
  const ask = custom?.trim()
    ? `Write speaker notes for this slide. Follow this request from the presenter: ${custom.trim()}`
    : 'Write 3 short sentences the presenter can say for this slide, and end with one question to ask the audience.';
  return `Presentation: "${deckTitle}".\nSlide text:\n${slideText || '(no text on this slide)'}\n\n${ask}`;
}

export async function speakerNotes(slideText: string, deckTitle: string, engine: EngineId, signal?: AbortSignal, custom?: string): Promise<string> {
  const out = await generate(
    {
      system: 'You help teachers and presenters. Reply with the speaker notes only.',
      prompt: speakerNotesPrompt(slideText, deckTitle, custom),
      maxTokens: custom?.trim() ? 320 : 220,
      signal,
    },
    engine,
  );
  return cleanReply(out).replace(/\n+/g, ' ');
}

/** Plain text → slide HTML. Several lines become a bullet list when the original was a list. */
export function textToHtml(text: string, asList: boolean): string {
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (asList && lines.length > 1) return `<ul>${lines.map((l) => `<li><p>${esc(l)}</p></li>`).join('')}</ul>`;
  return lines.map((l) => `<p>${esc(l)}</p>`).join('') || '<p></p>';
}
