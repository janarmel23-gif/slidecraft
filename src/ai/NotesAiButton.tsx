import { useEffect, useRef, useState } from 'react';
import { getCurrentSlide, isSurfaceId, useEditor } from '../store/editorStore';
import { htmlText } from '../editor/tools/logic';
import type { SlideElement } from '../model/types';
import { useDismiss } from '../ui/ContextMenu';
import { Icon } from '../ui/Icon';
import { useEngine } from './local/engine';
import { speakerNotes } from './local/tasks';

const textOf = (el: SlideElement) => ('html' in el && typeof el.html === 'string' ? htmlText(el.html) : '');

const EXAMPLES = ['Summarize this slide in two sentences', 'Add a real-life example a 10-year-old would get', 'Write it as a short script with a joke to open', 'Include one fun fact and a question for the class'];

/**
 * Split button for the notes pane: the main half writes notes the usual way, the arrow opens a
 * custom prompt ("summarize this and add an analogy…"). Notes are added under any existing
 * notes, so nothing is lost; Ctrl+Z undoes it.
 */
export function NotesAiButton() {
  const slide = useEditor(getCurrentSlide);
  const deckTitle = useEditor((s) => s.deck?.title ?? '');
  const engine = useEngine((s) => s.engine);
  const loading = useEngine((s) => s.loading);
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  useDismiss(open, wrap, () => setOpen(false));
  useEffect(() => () => abort.current?.abort(), []);
  if (!slide || isSurfaceId(slide.id)) return null;

  const run = async (custom?: string) => {
    setOpen(false);
    setError('');
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true);
    const slideId = slide.id;
    try {
      const text = slide.elements.map(textOf).filter(Boolean).join('\n');
      const notes = await speakerNotes(text, deckTitle, engine, ctl.signal, custom);
      if (!notes.trim()) throw new Error('The AI gave an empty answer. Try again.');
      useEditor.getState().update((d) => {
        const s = d.slides.find((x) => x.id === slideId);
        if (s) s.notes = s.notes.trim() ? `${s.notes.trim()}\n\n${notes}` : notes;
      });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (abort.current === ctl) setBusy(false);
    }
  };

  return (
    <div className="notes-ai" ref={wrap}>
      {busy ? (
        <span className="notes-ai-busy" role="status">
          <span className="spinner" aria-hidden="true" /> {loading != null ? `Loading AI… ${loading}%` : 'Writing notes…'}
          <button className="btn small ghost" onClick={() => abort.current?.abort()}>Stop</button>
        </span>
      ) : (
        <div className="split-btn">
          <button className="btn small" title="Write speaker notes for this slide with the built-in AI" onClick={() => void run()}>
            <Icon name="sparkle" size={14} /> Generate notes
          </button>
          <button className="btn small split-arrow" title="Generate with a custom prompt" aria-label="Generate with a custom prompt" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <Icon name="chevronDown" size={14} />
          </button>
        </div>
      )}
      {error && <span className="error small" role="alert">{error}</span>}
      {open && (
        <div className="notes-ai-pop">
          <label className="field">
            <span>Custom prompt</span>
            <textarea
              autoFocus
              rows={3}
              value={prompt}
              placeholder="e.g. Summarize this page and include an analogy from sports"
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && prompt.trim()) void run(prompt);
              }}
            />
          </label>
          <div className="notes-ai-examples">
            {EXAMPLES.map((x) => (
              <button key={x} className="chip" onClick={() => setPrompt(x)}>{x}</button>
            ))}
          </div>
          <div className="row gap">
            <span className="muted small grow">Runs on this device · Ctrl+Enter</span>
            <button className="btn small primary" disabled={!prompt.trim()} onClick={() => void run(prompt)}>
              <Icon name="sparkle" size={14} /> Generate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
