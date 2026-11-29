import { useEffect, useState } from 'react';
import { create } from 'zustand';
import type { Slide } from '../model/types';
import { LANGUAGES, languageName, translateTexts } from '../ai/translate';
import { existingTranslations, slideSubtitleLines } from '../ai/translateDeck';

/**
 * Live subtitles for the slide show: a translation of the slide (or of the speaker notes) in a
 * bar at the bottom of the screen. C turns them on and off.
 */
interface SubsPrefs {
  on: boolean;
  lang: string;
  from: string;
  source: 'slide' | 'notes';
}
const KEY = 'slidecraft.subtitles';
const load = (): SubsPrefs => {
  try {
    return { on: false, lang: 'id', from: 'en', source: 'slide', ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SubsPrefs>) };
  } catch {
    return { on: false, lang: 'id', from: 'en', source: 'slide' };
  }
};
export const useSubtitles = create<SubsPrefs>(() => load());
export function setSubtitles(patch: Partial<SubsPrefs>) {
  useSubtitles.setState(patch);
  try {
    localStorage.setItem(KEY, JSON.stringify(useSubtitles.getState()));
  } catch {
    /* private mode */
  }
}
export const toggleSubtitles = () => setSubtitles({ on: !useSubtitles.getState().on });

/** Translations already on a bilingual slide, in reading order. */
function bilingualLines(slide: Slide, lang: string): string[] {
  const out: string[] = [];
  const els = [...slide.elements].sort((a, b) => (a.placeholder === 'title' ? -1 : b.placeholder === 'title' ? 1 : a.y - b.y || a.x - b.x));
  for (const el of els) if ((el.type === 'text' || el.type === 'shape') && el.html) out.push(...existingTranslations(el.html, lang));
  return out;
}

async function linesFor(slide: Slide, p: SubsPrefs): Promise<string[]> {
  if (p.source === 'slide') {
    const ready = bilingualLines(slide, p.lang);
    if (ready.length) return ready;
  }
  const src = slideSubtitleLines(slide, p.source);
  return src.length ? translateTexts(src, p.from, p.lang) : [];
}

export function SubtitleBar({ slide, next }: { slide: Slide | undefined; next: Slide | undefined }) {
  const p = useSubtitles();
  const [lines, setLines] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!p.on || !slide) return;
    let alive = true;
    setLines(null);
    setError(null);
    linesFor(slide, p)
      .then((l) => {
        if (!alive) return;
        setLines(l);
        // Get the next slide ready so its subtitles appear at once.
        if (next) void linesFor(next, p).catch(() => undefined);
      })
      .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, [slide, next, p]);

  if (!p.on || !slide) return null;
  return (
    <div className="show-subs" lang={p.lang} onClick={(e) => e.stopPropagation()} aria-live="polite">
      <span className="subs-lang">{languageName(p.lang)}</span>
      {error ? (
        <span className="subs-line muted">Can’t translate right now: {error}</span>
      ) : lines === null ? (
        <span className="subs-line muted">Translating…</span>
      ) : lines.length === 0 ? (
        <span className="subs-line muted">{p.source === 'notes' ? 'No speaker notes on this slide.' : 'No text on this slide.'}</span>
      ) : (
        <>
          <span className="subs-title">{lines[0]}</span>
          {lines.length > 1 && <span className="subs-line">{lines.slice(1).join(' · ')}</span>}
        </>
      )}
    </div>
  );
}

/** The CC menu in the slide show controls. */
export function SubtitleMenu({ onClose }: { onClose: () => void }) {
  const p = useSubtitles();
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div className="timer-menu subs-menu" onClick={stop} onContextMenu={stop}>
      <strong>Subtitles (C)</strong>
      <button className={!p.on ? 'active' : ''} onClick={() => (setSubtitles({ on: false }), onClose())}>Off</button>
      {LANGUAGES.filter((l) => l.code !== p.from).map((l) => (
        <button key={l.code} className={p.on && p.lang === l.code ? 'active' : ''} onClick={() => (setSubtitles({ on: true, lang: l.code }), onClose())}>
          {l.name}
        </button>
      ))}
      <strong>Translate</strong>
      <button className={p.source === 'slide' ? 'active' : ''} onClick={() => setSubtitles({ source: 'slide' })}>Slide text</button>
      <button className={p.source === 'notes' ? 'active' : ''} onClick={() => setSubtitles({ source: 'notes' })}>Speaker notes</button>
      <label className="subs-from">
        From
        <select value={p.from} onChange={(e) => setSubtitles({ from: e.target.value })}>
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>{l.name}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
