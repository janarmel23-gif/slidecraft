import { useEffect, useRef, useState } from 'react';
import { getCurrentSlide, useEditor } from '../store/editorStore';
import { htmlText } from '../editor/tools/logic';
import { createText } from '../model/factories';
import type { SlideElement } from '../model/types';
import { chromeStatus, hasWebGPU, LOCAL_MODELS, prepare, setEngine, suggestEngine, useEngine, type ChromeStatus, type EngineId } from './local/engine';
import { magicWrite, speakerNotes, textToHtml, type WriteMode } from './local/tasks';

/** Choose the on-device engine; shows download progress. */
export function EnginePicker({ compact }: { compact?: boolean }) {
  const { engine, loading, ready, notice } = useEngine();
  const [chrome, setChrome] = useState<ChromeStatus>('unavailable');
  const [error, setError] = useState('');
  useEffect(() => {
    void chromeStatus().then(setChrome);
    void suggestEngine();
  }, []);
  const gpu = hasWebGPU();
  const options: { id: EngineId; title: string; detail: string; disabled?: boolean }[] = [
    {
      id: 'chrome',
      title: "Browser's built-in AI",
      detail: chrome === 'available' ? 'Ready · nothing to download' : chrome === 'unavailable' ? 'Not available in this browser' : 'The browser downloads its model once',
      disabled: chrome === 'unavailable',
    },
    ...(['fast', 'better'] as const).map((k) => ({
      id: k,
      title: `${LOCAL_MODELS[k].label} model`,
      detail: `${ready[k] ? 'Loaded · ' : ''}${gpu ? LOCAL_MODELS[k].sizeGpu : LOCAL_MODELS[k].sizeCpu} one-time download${gpu ? '' : ' · runs on CPU (slower)'}`,
    })),
  ];
  const load = async () => {
    setError('');
    try {
      await prepare(engine);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <div className={`engine-picker ${compact ? 'compact' : ''}`}>
      {options.map((o) => (
        <label key={o.id} className={`engine-opt ${engine === o.id ? 'active' : ''} ${o.disabled ? 'disabled' : ''}`}>
          <input type="radio" name="ai-engine" checked={engine === o.id} disabled={o.disabled} onChange={() => setEngine(o.id)} />
          <span>
            <strong>{o.title}</strong>
            <span className="muted small">{o.detail}</span>
          </span>
        </label>
      ))}
      {loading != null ? (
        <div className="engine-progress" role="progressbar" aria-valuenow={loading} aria-valuemin={0} aria-valuemax={100}>
          <div style={{ width: `${loading}%` }} />
          <span>Loading the AI model… {loading}%</span>
        </div>
      ) : (
        !ready[engine] && engine !== 'chrome' && !compact && (
          <button className="btn small" onClick={() => void load()}>Download and load now</button>
        )
      )}
      {notice && <p className="muted small">{notice}</p>}
      {error && <p className="error small" role="alert">{error}</p>}
      {!compact && <p className="muted small">Runs on this device. Your text never leaves your computer. Model files come from the Hugging Face CDN and stay cached.</p>}
    </div>
  );
}

const MODES: { id: WriteMode; label: string }[] = [
  { id: 'improve', label: '✨ Improve' },
  { id: 'shorter', label: '✂️ Shorter' },
  { id: 'longer', label: '➕ Longer' },
  { id: 'simpler', label: '🧒 Simpler for kids' },
  { id: 'grammar', label: '✔️ Fix grammar' },
  { id: 'formal', label: '👔 Formal' },
  { id: 'fun', label: '🎉 Fun' },
  { id: 'bullets', label: '• Bullet points' },
  { id: 'translate', label: '🌐 Translate' },
];

const textOf = (el: SlideElement | undefined) => (el && 'html' in el && typeof el.html === 'string' ? htmlText(el.html) : '');

export function AiPanel() {
  const slide = useEditor(getCurrentSlide);
  const selectedIds = useEditor((s) => s.selectedIds);
  const deckTitle = useEditor((s) => s.deck?.title ?? '');
  const engine = useEngine((s) => s.engine);
  const selected = slide?.elements.find((e) => e.id === selectedIds[0]);
  const source = textOf(selected);
  const [language, setLanguage] = useState('Filipino');
  const [notesPrompt, setNotesPrompt] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ kind: 'write' | 'notes'; text: string; targetId?: string; list?: boolean } | null>(null);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const run = async (label: string, job: (signal: AbortSignal) => Promise<void>) => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(label);
    setError('');
    setResult(null);
    try {
      await job(ctl.signal);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (abort.current === ctl) setBusy(null);
    }
  };

  const write = (mode: WriteMode) =>
    run(MODES.find((m) => m.id === mode)!.label, async (signal) => {
      const el = selected!;
      const out = await magicWrite(source, mode, engine, { language, signal });
      const wasList = 'html' in el && typeof el.html === 'string' && el.html.includes('<li');
      setResult({ kind: 'write', text: out, targetId: el.id, list: wasList || mode === 'bullets' });
    });

  const notes = () =>
    run('Speaker notes', async (signal) => {
      const text = (slide?.elements ?? []).map(textOf).filter(Boolean).join('\n');
      setResult({ kind: 'notes', text: await speakerNotes(text, deckTitle, engine, signal, notesPrompt) });
    });

  const apply = (how: 'replace' | 'new' | 'append') => {
    if (!result) return;
    const st = useEditor.getState();
    if (result.kind === 'notes') {
      st.update((d) => {
        const s = d.slides.find((x) => x.id === st.currentSlideId);
        if (s) s.notes = how === 'append' && s.notes.trim() ? `${s.notes.trim()}\n\n${result.text}` : result.text;
      });
    } else if (how === 'replace' && result.targetId) {
      st.updateElements([result.targetId], (el) => {
        if ('html' in el) el.html = textToHtml(result.text, !!result.list);
      });
    } else if (st.deck) {
      st.addElement(createText(st.deck.theme, { html: textToHtml(result.text, !!result.list), x: 160, y: 160, w: 900, h: 300 }));
    }
    setResult(null);
  };

  return (
    <div className="ai-panel">
      <p className="muted small">Free AI built into SlideCraft. No account or API key needed.</p>
      <h3>AI engine</h3>
      <EnginePicker />

      <h3>Magic Write</h3>
      {source ? (
        <>
          <p className="muted small ai-source">“{source.length > 90 ? `${source.slice(0, 90)}…` : source}”</p>
          <div className="ai-modes">
            {MODES.map((m) => (
              <button key={m.id} className="btn small" disabled={!!busy} onClick={() => void write(m.id)}>{m.label}</button>
            ))}
          </div>
          <label className="field">
            <span>Translate to</span>
            <input list="ai-langs" value={language} onChange={(e) => setLanguage(e.target.value)} />
            <datalist id="ai-langs">
              {['Filipino', 'Cebuano', 'English', 'Spanish', 'French', 'Japanese', 'Korean', 'Chinese', 'Indonesian', 'Arabic'].map((l) => <option key={l} value={l} />)}
            </datalist>
          </label>
        </>
      ) : (
        <p className="muted small">Select a text box or a shape with text to rewrite, shorten, simplify or translate it.</p>
      )}

      <h3>Speaker notes</h3>
      <label className="field">
        <span>Custom prompt (optional)</span>
        <input value={notesPrompt} placeholder="e.g. Summarize and add an analogy from cooking" onChange={(e) => setNotesPrompt(e.target.value)} />
      </label>
      <button className="btn small block" disabled={!!busy} onClick={() => void notes()}>📝 {notesPrompt.trim() ? 'Write notes with my prompt' : 'Write notes for this slide'}</button>

      {busy && (
        <div className="ai-busy" role="status">
          <span className="spinner" aria-hidden="true" /> {busy}… <button className="btn small ghost" onClick={() => abort.current?.abort()}>Stop</button>
        </div>
      )}
      {error && <p className="error small" role="alert">{error}</p>}
      {result && (
        <div className="ai-result">
          <div className="ai-result-text">{result.text || '(empty answer: try again)'}</div>
          <div className="row gap wrap">
            {result.kind === 'write' ? (
              <>
                <button className="btn small primary" disabled={!result.text} onClick={() => apply('replace')}>Replace text</button>
                <button className="btn small" disabled={!result.text} onClick={() => apply('new')}>Add as new text box</button>
              </>
            ) : (
              <>
                <button className="btn small primary" disabled={!result.text} onClick={() => apply('replace')}>Use as notes</button>
                <button className="btn small" disabled={!result.text} onClick={() => apply('append')}>Add to notes</button>
              </>
            )}
            <button className="btn small ghost" onClick={() => setResult(null)}>Discard</button>
          </div>
          <p className="muted small">AI can make mistakes. Check facts before presenting.</p>
        </div>
      )}
    </div>
  );
}
