import { create } from 'zustand';
import { ID, ID_PATTERNS } from './id';
import { browserTranslatorStatus, translateTexts } from '../ai/translate';

/**
 * The language of SlideCraft's own interface (menus, buttons, tips).
 *
 * The app is written in English. When another language is picked, the visible interface text is
 * swapped in place: first from a hand-written dictionary (Bahasa Indonesia), then, for anything
 * not in it and for other languages, with the browser's built-in translator (cached in this
 * browser). Slides, text being edited and anything the user typed are never touched.
 */

type Dict = { words: Record<string, string>; patterns: [RegExp, string][] };
const DICTS: Record<string, Dict> = { id: { words: ID, patterns: ID_PATTERNS } };
/** Languages with a hand-written dictionary (others use the browser's translator only). */
export const UI_DICTIONARY_LANGS = Object.keys(DICTS);

const KEY = 'slidecraft.uiLanguage';
const cacheKey = (lang: string) => `slidecraft.uiCache.${lang}`;

function savedLang(): string {
  try {
    return localStorage.getItem(KEY) || 'en';
  } catch {
    return 'en';
  }
}

export const useUiLanguage = create<{ lang: string; machine: 'idle' | 'working' | 'unavailable' }>(() => ({ lang: savedLang(), machine: 'idle' }));

/** Never translate inside these: slides, editable text, user content, code. */
const SKIP = [
  '.sc-slide',
  '.sc-el',
  '.slide-frame',
  '.thumb',
  '.strip-item',
  '.sorter',
  '.outline-view',
  '[contenteditable]',
  'input',
  'textarea',
  'select',
  'code',
  'kbd',
  'script',
  'style',
  '.deck-title',
  '.title-input',
  '.account-head',
  '.notes-pane',
  '.show-stage',
  '.show-subs',
  '.sp-label',
  '.symbol-grid',
  '.wordart-sample',
  '[data-no-translate]',
].join(',');

let machineCache: Record<string, string> = {};
const pending = new Set<string>();
let machineTimer: ReturnType<typeof setTimeout> | undefined;

function loadMachineCache(lang: string) {
  try {
    machineCache = JSON.parse(localStorage.getItem(cacheKey(lang)) ?? '{}') as Record<string, string>;
  } catch {
    machineCache = {};
  }
}

/** Translate one piece of interface text, or null when we don't (yet) have a translation. */
export function translateUi(text: string, lang: string): string | null {
  if (lang === 'en') return null;
  const key = text.trim();
  if (!key || key.length > 220 || !/[A-Za-z]{2}/.test(key)) return null;
  const dict = DICTS[lang];
  // An emoji or symbol in front ("💬 Comments", "✦ Effects") stays; the words after it are translated.
  const [, prefix, words] = /^([^\p{L}\p{N}]*)([\s\S]*)$/u.exec(key)!;
  let out: string | undefined = dict?.words[key] ?? (prefix && dict?.words[words] ? prefix + dict.words[words] : undefined);
  if (!out && dict) {
    for (const [re, rep] of dict.patterns) if (re.test(key)) out = key.replace(re, rep);
  }
  out ??= machineCache[key];
  if (!out) {
    pending.add(key);
    return null;
  }
  // Keep the spaces around the text as they were.
  const lead = text.match(/^\s*/)![0];
  const trail = text.match(/\s*$/)![0];
  return lead + out + trail;
}

// ------------------------------------------------------------------ DOM swapping

const ATTRS = ['title', 'placeholder', 'aria-label'] as const;
/** What we last wrote into a node, and the English it replaced. */
const textState = new WeakMap<Text, { shown: string; english: string }>();
const attrState = new WeakMap<Element, Record<string, { shown: string; english: string }>>();

function skipped(el: Element | null): boolean {
  return !el || !!el.closest(SKIP);
}

function translateTextNode(node: Text, lang: string) {
  const value = node.nodeValue ?? '';
  const st = textState.get(node);
  if (st && value === st.shown) return; // our own change
  const english = value;
  const out = translateUi(english, lang);
  if (out === null || out === english) {
    textState.delete(node);
    return;
  }
  textState.set(node, { shown: out, english });
  node.nodeValue = out;
}

function translateAttrs(el: Element, lang: string) {
  for (const a of ATTRS) {
    const value = el.getAttribute(a);
    if (!value) continue;
    const all = attrState.get(el) ?? {};
    if (all[a] && value === all[a].shown) continue;
    const out = translateUi(value, lang);
    if (out === null || out === value) continue;
    all[a] = { shown: out, english: value };
    attrState.set(el, all);
    el.setAttribute(a, out);
  }
}

function walk(root: Node, lang: string) {
  if (root.nodeType === Node.TEXT_NODE) {
    if (!skipped((root as Text).parentElement)) translateTextNode(root as Text, lang);
    return;
  }
  if (!(root instanceof Element) || skipped(root)) return;
  translateAttrs(root, lang);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n instanceof Element && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) translateTextNode(n as Text, lang);
    else translateAttrs(n as Element, lang);
  }
}

/** Put the English back everywhere (switching to English, or before switching languages). */
function restoreEnglish(root: Element) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      const st = textState.get(n as Text);
      if (st && n.nodeValue === st.shown) n.nodeValue = st.english;
      textState.delete(n as Text);
    } else {
      const all = attrState.get(n as Element);
      if (!all) continue;
      for (const [a, st] of Object.entries(all)) if ((n as Element).getAttribute(a) === st.shown) (n as Element).setAttribute(a, st.english);
      attrState.delete(n as Element);
    }
  }
}

/** Ask the browser's translator for interface text the dictionary doesn't have. */
function scheduleMachine(lang: string) {
  if (!pending.size || useUiLanguage.getState().machine === 'unavailable') return;
  clearTimeout(machineTimer);
  machineTimer = setTimeout(async () => {
    if ((await browserTranslatorStatus('en', lang)) !== 'available') {
      // Downloading a language pack needs a click; the picker starts it. Until then, dictionary only.
      pending.clear();
      if (useUiLanguage.getState().lang === lang) useUiLanguage.setState({ machine: 'unavailable' });
      return;
    }
    const batch = [...pending].slice(0, 120);
    batch.forEach((t) => pending.delete(t));
    useUiLanguage.setState({ machine: 'working' });
    try {
      const out = await translateTexts(batch, 'en', lang);
      batch.forEach((t, i) => out[i] && (machineCache[t] = out[i]));
      localStorage.setItem(cacheKey(lang), JSON.stringify(machineCache));
    } catch {
      /* keep English for now */
    }
    if (useUiLanguage.getState().lang !== lang) return;
    useUiLanguage.setState({ machine: 'idle' });
    walk(document.body, lang);
    if (pending.size) scheduleMachine(lang);
  }, 400);
}

let observer: MutationObserver | null = null;

function apply(lang: string) {
  observer?.disconnect();
  observer = null;
  restoreEnglish(document.body);
  document.documentElement.lang = lang;
  if (lang === 'en') return;
  loadMachineCache(lang);
  walk(document.body, lang);
  scheduleMachine(lang);
  observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') walk(r.target, lang);
      else if (r.type === 'attributes') {
        if (r.target instanceof Element && !skipped(r.target)) translateAttrs(r.target, lang);
      } else r.addedNodes.forEach((n) => walk(n, lang));
    }
    scheduleMachine(lang);
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
}

/** Switch the interface language (and remember it). */
export async function setUiLanguage(lang: string) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* private mode */
  }
  useUiLanguage.setState({ lang, machine: 'idle' });
  apply(lang);
  // From a click, start the browser's language-pack download so missing text can be translated.
  if (lang !== 'en' && (await browserTranslatorStatus('en', lang)) === 'downloadable') {
    void translateTexts(['Hello'], 'en', lang).then(() => useUiLanguage.getState().lang === lang && apply(lang)).catch(() => undefined);
  }
}

/** Call once at start-up. */
export function startUiLanguage() {
  const lang = useUiLanguage.getState().lang;
  if (lang !== 'en') apply(lang);
}
