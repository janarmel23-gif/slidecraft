import { useEffect, useMemo, useRef, useState } from 'react';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { Modal } from '../../ui/Modal';
import { LANGUAGES, languageName, translationEngine, useTranslateProgress, type Engine } from '../../ai/translate';
import { removeTranslations, translatedCopy, translateSlides, type TranslateMode } from '../../ai/translateDeck';
import { LOCAL_MODELS, useEngine } from '../../ai/local/engine';
import { db } from '../../storage/db';
import { uid } from '../../model/factories';
import { navigate } from '../../app/router';
import { showNotice } from '../../io/pptx/browser';

const PREF = 'slidecraft.translatePrefs';
type Prefs = { from: string; to: string; mode: TranslateMode | 'copy'; scope: 'slide' | 'all'; notes: boolean };
const DEFAULTS: Prefs = { from: 'en', to: 'id', mode: 'bilingual', scope: 'all', notes: true };
const loadPrefs = (): Prefs => {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(PREF) ?? '{}') as Partial<Prefs>) };
  } catch {
    return DEFAULTS;
  }
};

/**
 * Review → Translate slides: make bilingual slides (translation under each line), translate the
 * text in place, or make a translated copy of the whole presentation.
 */
export function TranslateDialog({ onClose }: { onClose: () => void }) {
  const deck = useEditor((s) => s.deck)!;
  const current = useEditor(getCurrentSlide);
  const [p, setP] = useState<Prefs>(loadPrefs);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const downloading = useTranslateProgress((s) => s.downloading);
  const aiLoading = useEngine((s) => s.loading);
  const aiModel = useEngine((s) => s.engine);
  const abort = useRef<AbortController | null>(null);
  const set = (patch: Partial<Prefs>) => setP((x) => ({ ...x, ...patch }));

  useEffect(() => {
    try {
      localStorage.setItem(PREF, JSON.stringify(p));
    } catch {
      /* private mode */
    }
  }, [p]);
  useEffect(() => {
    let alive = true;
    setEngine(null);
    void translationEngine(p.from, p.to).then((e) => alive && setEngine(e));
    return () => {
      alive = false;
    };
  }, [p.from, p.to]);

  const hasTranslations = useMemo(() => deck.slides.some((s) => JSON.stringify(s.elements).includes('data-tr')), [deck]);
  const busy = !!progress;
  const scopeIds = p.mode === 'copy' || p.scope === 'all' ? undefined : current ? [current.id] : [];

  const run = async () => {
    setError(null);
    const ctrl = new AbortController();
    abort.current = ctrl;
    setProgress({ done: 0, total: 1 });
    const common = { from: p.from, to: p.to, notes: p.notes, signal: ctrl.signal, onProgress: (done: number, total: number) => setProgress({ done, total }) };
    try {
      if (p.mode === 'copy') {
        const copy = await translatedCopy(deck, common, uid());
        await db.decks.put(copy);
        onClose();
        showNotice(`Made a ${languageName(p.to)} copy: “${copy.title}”`, ['The original presentation is unchanged.'], 'success', { href: `#/edit/${copy.id}`, label: 'Open the copy' });
        navigate({ name: 'edit', id: copy.id });
        return;
      }
      // Translate a copy of the slides (it takes a while), then swap them in as one undo step.
      const slides = structuredClone(deck.slides);
      await translateSlides(slides, { ...common, mode: p.mode, slideIds: scopeIds });
      const changed = new Map(slides.map((s) => [s.id, s]));
      const ids = scopeIds ?? slides.map((s) => s.id);
      useEditor.getState().update((d) => {
        d.slides.forEach((s, i) => {
          if (ids.includes(s.id) && changed.has(s.id)) d.slides[i] = changed.get(s.id)!;
        });
      });
      onClose();
      showNotice(
        p.mode === 'bilingual' ? `Added ${languageName(p.to)} under the text` : `Translated into ${languageName(p.to)}`,
        [p.mode === 'bilingual' ? 'Each line now has its translation under it. Ctrl+Z undoes it.' : 'Ctrl+Z puts the original text back.'],
        'success',
      );
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e));
    } finally {
      setProgress(null);
      abort.current = null;
    }
  };

  const remove = () => {
    useEditor.getState().update((d) => removeTranslations(d.slides as never, scopeIds));
    onClose();
    showNotice('Removed the translations', ['Ctrl+Z brings them back.'], 'success');
  };

  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <Modal title="Translate slides" onClose={() => (abort.current?.abort(), onClose())}>
      <div className="insert-dialog translate-dialog">
        <div className="row gap">
          <label className="field grow">
            <span>From</span>
            <select value={p.from} disabled={busy} onChange={(e) => set({ from: e.target.value })}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </select>
          </label>
          <button className="btn ghost swap-btn" title="Swap languages" disabled={busy} onClick={() => set({ from: p.to, to: p.from })}>⇄</button>
          <label className="field grow">
            <span>To</span>
            <select value={p.to} disabled={busy} onChange={(e) => set({ to: e.target.value })}>
              {LANGUAGES.filter((l) => l.code !== p.from).map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="pop-title">How</div>
        <div className="choice-list" role="radiogroup" aria-label="How to translate">
          {(
            [
              ['bilingual', 'Bilingual slides', 'Keep the text and add the translation under each line. Great for teaching.'],
              ['replace', 'Replace the text', 'Swap the text for its translation (Ctrl+Z undoes it).'],
              ['copy', 'Translated copy', 'Make a new presentation in the other language. This one stays as it is.'],
            ] as const
          ).map(([v, title, hint]) => (
            <label key={v} className={`choice ${p.mode === v ? 'active' : ''}`}>
              <input type="radio" name="tr-mode" checked={p.mode === v} disabled={busy} onChange={() => set({ mode: v })} />
              <span>
                <strong>{title}</strong>
                <span className="muted small">{hint}</span>
              </span>
            </label>
          ))}
        </div>

        <div className="row gap wrap">
          {p.mode !== 'copy' && (
            <div className="seg">
              <button className={p.scope === 'slide' ? 'active' : ''} disabled={busy} onClick={() => set({ scope: 'slide' })}>This slide</button>
              <button className={p.scope === 'all' ? 'active' : ''} disabled={busy} onClick={() => set({ scope: 'all' })}>{`All slides (${deck.slides.length})`}</button>
            </div>
          )}
          <label className="check">
            <input type="checkbox" checked={p.notes} disabled={busy} onChange={(e) => set({ notes: e.target.checked })} /> Speaker notes too
          </label>
        </div>

        <p className="muted small engine-note">
          {engine === 'browser' && '✓ Uses your browser’s built-in translator: free, private and works offline after the first use.'}
          {engine === 'ai' && `Uses SlideCraft’s built-in AI on this device (free, private). The first time it downloads the ${LOCAL_MODELS[aiModel === 'better' ? 'better' : 'fast'].label.toLowerCase()} model (${LOCAL_MODELS[aiModel === 'better' ? 'better' : 'fast'].sizeGpu}). For faster, better translations use Google Chrome, which has a translator built in.`}
          {!engine && 'Checking the translator…'}
        </p>

        {(progress || downloading !== null || aiLoading !== null) && (
          <div className="tr-progress">
            <div className="tr-bar"><span style={{ width: `${downloading ?? aiLoading ?? pct}%` }} /></div>
            <span className="muted small">
              {downloading !== null ? `Downloading the ${languageName(p.to)} language pack… ${downloading}%` : aiLoading !== null ? `Loading the AI model… ${aiLoading}%` : `Translating ${progress!.done} of ${progress!.total} lines…`}
            </span>
          </div>
        )}
        {error && <p className="error small">{error}</p>}

        <div className="row gap">
          {hasTranslations && p.mode === 'bilingual' && !busy && (
            <button className="btn ghost" onClick={remove}>Remove translations</button>
          )}
          <span className="grow" />
          <button className="btn" onClick={() => (busy ? abort.current?.abort() : onClose())}>{busy ? 'Stop' : 'Cancel'}</button>
          <button className="btn primary" disabled={busy || !engine || p.from === p.to} onClick={() => void run()}>
            {busy ? 'Translating…' : 'Translate'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
