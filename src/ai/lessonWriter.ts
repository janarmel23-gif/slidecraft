import { z } from 'zod';
import type { SlideSpec } from '../templates/blueprints';
import { claudeClient, MODEL } from './claude';

/** One slide as Claude writes it: the same fields as SlideSpec, all optional except kind/notes. */
const Pair = <A extends string, B extends string>(a: A, b: B) => z.object({ [a]: z.string(), [b]: z.string() } as Record<A | B, z.ZodString>);
const AiSlide = z.object({
  kind: z.string(),
  notes: z.string().describe('Speaker notes for the teacher: what to say, a question to ask, a common misconception.'),
  title: z.string().optional(),
  kicker: z.string().optional(),
  subtitle: z.string().optional(),
  footer: z.string().optional(),
  number: z.string().optional(),
  items: z.array(z.string()).optional(),
  highlight: z.string().optional(),
  text: z.string().optional(),
  quote: z.string().optional(),
  author: z.string().optional(),
  caption: z.string().optional(),
  question: z.string().optional(),
  options: z.array(z.string()).optional(),
  answer: z.number().int().optional(),
  explanation: z.string().optional(),
  minutes: z.number().int().optional(),
  emoji: z.string().optional(),
  count: z.number().int().optional(),
  left: z.object({ heading: z.string(), items: z.array(z.string()) }).optional(),
  right: z.object({ heading: z.string(), items: z.array(z.string()) }).optional(),
  words: z.array(Pair('term', 'meaning')).optional(),
  steps: z.array(Pair('label', 'text')).optional(),
  stats: z.array(Pair('value', 'label')).optional(),
  people: z.array(Pair('name', 'role')).optional(),
  cards: z.array(Pair('emoji', 'label')).optional(),
  bars: z.array(z.object({ label: z.string(), value: z.number() })).optional(),
});
const Lesson = z.object({ slides: z.array(AiSlide) });
export type AiSlide = z.infer<typeof AiSlide>;

export interface LessonRequest {
  topic: string;
  /** e.g. "Upper primary (Grades 4–6, ages 9–12)" */
  audience?: string;
  /** Output language, e.g. "English", "Filipino". */
  language?: string;
  /** Extra guidance from the teacher. */
  instructions?: string;
  specs: SlideSpec[];
}

const SYSTEM = `You write the content of classroom and business slide decks.
You receive a list of slide templates as JSON. Rewrite every slide with real, accurate content about the topic, for the audience given.
Rules:
- Return exactly one slide per template, in the same order, with the same "kind".
- Fill the same fields the template uses. Keep each list the same length as in the template (same number of items, options, words, steps, cards, stats, bars).
- Slides are read from across a room: titles up to 6 words, list items up to 12 words, meanings and step texts up to 16 words.
- Quiz slides: one clearly correct option; "answer" is its 0-based index. Mix up which position is correct. Give a one-sentence explanation.
- Match vocabulary and examples to the audience's age. Use the requested language for all slide text and notes.
- "notes" are speaker notes for the presenter: 2-4 short sentences.
- Facts must be correct. If a template field does not fit the topic, write the closest sensible content instead of leaving it empty.`;

/** Ask Claude for lesson content shaped like the given slide templates. */
export async function writeLesson(req: LessonRequest, signal?: AbortSignal): Promise<{ specs: SlideSpec[]; notes: string[] }> {
  const client = await claudeClient();
  const { betaZodOutputFormat } = await import('@anthropic-ai/sdk/helpers/beta/zod');
  const brief = [
    `Topic: ${req.topic}`,
    req.audience && `Audience: ${req.audience}`,
    `Language: ${req.language || 'English'}`,
    req.instructions && `Teacher's instructions: ${req.instructions}`,
    '',
    'Slide templates (JSON):',
    JSON.stringify(req.specs),
  ]
    .filter((l): l is string => typeof l === 'string')
    .join('\n');
  const response = await client.beta.messages.parse(
    {
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      messages: [{ role: 'user', content: brief }],
      output_config: { effort: 'medium', format: betaZodOutputFormat(Lesson) },
      // If the model declines, the API retries on a suitable fallback model in the same call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    },
    { signal },
  );
  if (response.stop_reason === 'refusal') throw new Error('Claude could not write content for this topic. Try rephrasing it.');
  if (response.stop_reason === 'max_tokens') throw new Error('The lesson was too long to finish. Try fewer slides.');
  const out = response.parsed_output;
  if (!out) throw new Error('Claude returned content in an unexpected shape. Please try again.');
  return mergeLesson(req.specs, out.slides);
}

// ------------------------------------------------------------------ Merge (pure, tested)
const str = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
/** Same length as the template list (layouts are designed for it); pad from the template. */
function fit<T>(ai: T[] | undefined, tpl: T[]): T[] {
  if (!ai?.length) return tpl;
  return tpl.map((t, i) => ai[i] ?? t);
}

/**
 * Lay Claude's text over the templates. The template decides the kind and the shape, so a
 * missing or odd field can never break a layout: it just keeps the template's text.
 */
export function mergeLesson(specs: SlideSpec[], slides: AiSlide[]): { specs: SlideSpec[]; notes: string[] } {
  const notes: string[] = [];
  const merged = specs.map((tpl, i): SlideSpec => {
    const a = slides[i]?.kind === tpl.kind ? slides[i] : slides.find((s, j) => j >= i && s.kind === tpl.kind) ?? slides[i];
    notes.push(a?.notes?.trim() ?? '');
    if (!a) return tpl;
    switch (tpl.kind) {
      case 'cover':
        return { ...tpl, kicker: tpl.kicker && str(a.kicker, tpl.kicker), title: str(a.title, tpl.title), subtitle: str(a.subtitle, tpl.subtitle), footer: tpl.footer };
      case 'closing':
        return { ...tpl, title: str(a.title, tpl.title), subtitle: str(a.subtitle, tpl.subtitle) };
      case 'agenda':
        return { ...tpl, title: str(a.title, tpl.title), items: fit(a.items, tpl.items) };
      case 'section':
        return { ...tpl, title: str(a.title, tpl.title), subtitle: tpl.subtitle && str(a.subtitle, tpl.subtitle) };
      case 'bullets':
        return { ...tpl, title: str(a.title, tpl.title), items: fit(a.items, tpl.items), highlight: tpl.highlight && str(a.highlight, tpl.highlight) };
      case 'twoColumn':
        return {
          ...tpl,
          title: str(a.title, tpl.title),
          left: { heading: str(a.left?.heading, tpl.left.heading), items: fit(a.left?.items, tpl.left.items) },
          right: { heading: str(a.right?.heading, tpl.right.heading), items: fit(a.right?.items, tpl.right.items) },
        };
      case 'stats':
        return { ...tpl, title: str(a.title, tpl.title), stats: fit(a.stats, tpl.stats) };
      case 'quote':
        return { ...tpl, quote: str(a.quote, tpl.quote), author: str(a.author, tpl.author) };
      case 'team':
        return { ...tpl, title: str(a.title, tpl.title), people: fit(a.people, tpl.people) };
      case 'timeline':
      case 'steps':
        return { ...tpl, title: str(a.title, tpl.title), steps: fit(a.steps, tpl.steps) };
      case 'bars':
        return { ...tpl, title: str(a.title, tpl.title), bars: fit(a.bars, tpl.bars).map((b) => ({ label: b.label, value: Number.isFinite(b.value) ? Math.max(0, b.value) : 0 })), caption: tpl.caption && str(a.caption, tpl.caption) };
      case 'imageText':
        return { ...tpl, title: str(a.title, tpl.title), text: str(a.text, tpl.text) };
      case 'quiz': {
        const options = fit(a.options, tpl.options).map((o, j) => str(o, tpl.options[j]));
        const answer = Number.isInteger(a.answer) && a.answer! >= 0 && a.answer! < options.length ? a.answer! : tpl.answer;
        return { ...tpl, title: str(a.title, tpl.title), question: str(a.question, tpl.question), options, answer, explanation: tpl.explanation && str(a.explanation, tpl.explanation) };
      }
      case 'vocab':
        return { ...tpl, title: str(a.title, tpl.title), words: fit(a.words, tpl.words) };
      case 'kwl':
        return { ...tpl, title: str(a.title, tpl.title) };
      case 'discussion':
        return { ...tpl, title: str(a.title, tpl.title), question: str(a.question, tpl.question) };
      case 'cards':
        return { ...tpl, title: str(a.title, tpl.title), cards: fit(a.cards, tpl.cards) };
      case 'countIt': {
        const count = Number.isInteger(a.count) && a.count! >= 1 && a.count! <= 20 ? a.count! : tpl.count;
        return { ...tpl, title: str(a.title, tpl.title), emoji: str(a.emoji, tpl.emoji), count };
      }
    }
  });
  return { specs: merged, notes };
}
