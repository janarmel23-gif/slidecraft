import { create } from 'zustand';
import { magicWrite } from './local/tasks';
import { useEngine } from './local/engine';

/**
 * Free, on-device translation.
 *  1. The browser's built-in Translator (Chrome 138+): fast, good quality, works offline once the
 *     language pack is downloaded.
 *  2. Otherwise SlideCraft's built-in AI model (the one used by Magic Write), downloaded once.
 * Text never leaves the computer. Results are cached for the session.
 */

export interface Language {
  code: string;
  /** The language's own name, shown in menus. */
  name: string;
  /** English name, used to ask the AI model. */
  english: string;
}

/** Languages offered for slides, subtitles and the app itself. More can be added here. */
export const LANGUAGES: Language[] = [
  { code: 'en', name: 'English', english: 'English' },
  { code: 'id', name: 'Bahasa Indonesia', english: 'Indonesian' },
  { code: 'ms', name: 'Bahasa Melayu', english: 'Malay' },
  { code: 'fil', name: 'Filipino', english: 'Filipino' },
  { code: 'jv', name: 'Basa Jawa', english: 'Javanese' },
  { code: 'th', name: 'ไทย', english: 'Thai' },
  { code: 'vi', name: 'Tiếng Việt', english: 'Vietnamese' },
  { code: 'zh', name: '中文', english: 'Chinese (Simplified)' },
  { code: 'ja', name: '日本語', english: 'Japanese' },
  { code: 'ko', name: '한국어', english: 'Korean' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi' },
  { code: 'ar', name: 'العربية', english: 'Arabic' },
  { code: 'es', name: 'Español', english: 'Spanish' },
  { code: 'fr', name: 'Français', english: 'French' },
  { code: 'de', name: 'Deutsch', english: 'German' },
  { code: 'pt', name: 'Português', english: 'Portuguese' },
];
export const languageName = (code: string) => LANGUAGES.find((l) => l.code === code)?.name ?? code;
const englishName = (code: string) => LANGUAGES.find((l) => l.code === code)?.english ?? code;

// ------------------------------------------------------------------ Browser Translator API
type Availability = 'available' | 'downloadable' | 'downloading' | 'unavailable';
interface BrowserTranslator {
  translate(text: string, opts?: { signal?: AbortSignal }): Promise<string>;
  destroy?(): void;
}
interface TranslatorStatic {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<Availability>;
  create(o: { sourceLanguage: string; targetLanguage: string; monitor?: (m: EventTarget) => void; signal?: AbortSignal }): Promise<BrowserTranslator>;
}
const browserTranslatorApi = (): TranslatorStatic | undefined => (globalThis as unknown as { Translator?: TranslatorStatic }).Translator;

/** Can the browser translate this pair itself? ('downloadable' needs a click to start the download.) */
const statusCache = new Map<string, Availability>();
/** Some browsers have the API but never answer; give up after this long and use the AI model. */
const STATUS_TIMEOUT_MS = 3000;

export async function browserTranslatorStatus(from: string, to: string): Promise<Availability> {
  const api = browserTranslatorApi();
  if (!api) return 'unavailable';
  const key = `${from}>${to}`;
  const known = statusCache.get(key);
  if (known === 'available' || known === 'unavailable') return known;
  try {
    const status = await Promise.race<Availability>([
      api.availability({ sourceLanguage: from, targetLanguage: to }),
      new Promise<Availability>((resolve) => setTimeout(() => resolve('unavailable'), STATUS_TIMEOUT_MS)),
    ]);
    statusCache.set(key, status);
    return status;
  } catch {
    statusCache.set(key, 'unavailable');
    return 'unavailable';
  }
}

/** Progress of a language-pack or model download, for the UI. */
export const useTranslateProgress = create<{ downloading: number | null }>(() => ({ downloading: null }));

const translators = new Map<string, Promise<BrowserTranslator>>();
function browserTranslator(from: string, to: string): Promise<BrowserTranslator> {
  const key = `${from}>${to}`;
  let t = translators.get(key);
  if (!t) {
    t = browserTranslatorApi()!.create({
      sourceLanguage: from,
      targetLanguage: to,
      monitor: (m) =>
        m.addEventListener('downloadprogress', (e) => {
          const loaded = (e as unknown as { loaded: number }).loaded;
          useTranslateProgress.setState({ downloading: loaded >= 1 ? null : Math.round(loaded * 100) });
        }),
    });
    t.catch(() => translators.delete(key));
    translators.set(key, t);
  }
  return t;
}

// ------------------------------------------------------------------ Public API

const cache = new Map<string, string>();
const cacheKey = (from: string, to: string, text: string) => `${from}>${to}\u0000${text}`;
export const cachedTranslation = (text: string, from: string, to: string) => cache.get(cacheKey(from, to, text));

export type Engine = 'browser' | 'ai';
/** Which engine will be used for this pair. */
export async function translationEngine(from: string, to: string): Promise<Engine> {
  return (await browserTranslatorStatus(from, to)) === 'unavailable' ? 'ai' : 'browser';
}

/**
 * Translate several pieces of text (e.g. the lines of a slide). Empty strings stay empty.
 * Uses the browser translator when it can, otherwise the built-in AI model.
 */
export async function translateTexts(
  texts: string[],
  from: string,
  to: string,
  opts: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {},
): Promise<string[]> {
  const out = texts.map((t) => (from === to || !t.trim() ? t : cache.get(cacheKey(from, to, t))));
  const todo = out.map((v, i) => (v === undefined ? i : -1)).filter((i) => i >= 0);
  let done = texts.length - todo.length;
  opts.onProgress?.(done, texts.length);
  if (!todo.length) return out as string[];

  const engine = await translationEngine(from, to);
  const save = (i: number, value: string) => {
    out[i] = value;
    cache.set(cacheKey(from, to, texts[i]), value);
    opts.onProgress?.(++done, texts.length);
  };

  if (engine === 'browser') {
    const tr = await browserTranslator(from, to);
    for (const i of todo) {
      if (opts.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      save(i, (await tr.translate(texts[i], { signal: opts.signal })).trim());
    }
    return out as string[];
  }

  // The AI model translates a few lines at a time (keeping one line per input line).
  const ai = useEngine.getState().engine;
  for (let k = 0; k < todo.length; k += 6) {
    if (opts.signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    const batch = todo.slice(k, k + 6);
    const joined = batch.map((i) => texts[i].replace(/\n/g, ' ')).join('\n');
    const lines = (await magicWrite(joined, 'translate', ai, { language: englishName(to), signal: opts.signal })).split('\n');
    if (lines.length === batch.length) batch.forEach((i, n) => save(i, lines[n].trim()));
    else {
      for (const i of batch) save(i, (await magicWrite(texts[i], 'translate', ai, { language: englishName(to), signal: opts.signal })).replace(/\n/g, ' ').trim());
    }
  }
  return out as string[];
}
