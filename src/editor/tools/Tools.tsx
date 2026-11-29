import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { db, type VersionRecord } from '../../storage/db';
import { saveVersion } from '../../storage/autosave';
import { uid } from '../../model/factories';
import type { Presentation } from '../../model/types';
import { SlideThumb, SlideView } from '../../render/SlideView';
import { navigate } from '../../app/router';
import { Modal } from '../../ui/Modal';
import { useDismiss } from '../../ui/ContextMenu';
import { Icon } from '../../ui/Icon';
import { InsertHost } from './InsertMenu';
import { alignPositions, applyStyle, extractStyle, findInDeck, replaceInDeck, type AlignMode, type CopiedStyle } from './logic';

export type ToolDialog = 'find' | 'versions' | 'resize' | 'brand' | 'saveBrand' | null;
export const useTools = create<{ dialog: ToolDialog; printing: boolean; painter: CopiedStyle | null }>(() => ({ dialog: null, printing: false, painter: null }));
export const openTool = (dialog: ToolDialog) => useTools.setState({ dialog });

// ------------------------------------------------------------------ File menu
export function FileMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, ref, () => setOpen(false));
  const run = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  const makeCopy = async () => {
    const deck = useEditor.getState().deck;
    if (!deck) return;
    const now = Date.now();
    const copy: Presentation = { ...structuredClone(deck), id: uid(), title: `${deck.title} (copy)`, createdAt: now, updatedAt: now, drive: undefined };
    await db.decks.put(copy);
    navigate({ name: 'edit', id: copy.id });
  };
  const items: { icon: string; label: string; hint?: string; onClick: () => void }[] = [
    { icon: '🏠', label: 'Create new design', hint: 'Home', onClick: () => navigate({ name: 'home' }) },
    { icon: '📄', label: 'Make a copy', onClick: () => void makeCopy() },
    { icon: '🔍', label: 'Find and replace text', hint: 'Ctrl+F', onClick: () => openTool('find') },
    { icon: '🕘', label: 'Version history', onClick: () => openTool('versions') },
    { icon: '📐', label: 'Resize (Magic Resize)', onClick: () => openTool('resize') },
    { icon: '🎨', label: 'Brand Kit', onClick: () => openTool('brand') },
    { icon: '💾', label: 'Save to Brand Kit', onClick: () => openTool('saveBrand') },
    { icon: '🖨️', label: 'Print', hint: 'Ctrl+P', onClick: () => useTools.setState({ printing: true }) },
  ];
  return (
    <div className="menu-wrap" ref={ref}>
      <button className="tb-home file-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        File
      </button>
      {open && (
        <div className="dropdown file-menu" role="menu">
          {items.map((it) => (
            <button key={it.label} role="menuitem" aria-label={it.hint ? `${it.label} (${it.hint})` : it.label} onClick={run(it.onClick)}>
              <span className="fm-icon" aria-hidden="true">{it.icon}</span>
              <span className="grow">{it.label}</span>
              {it.hint && <kbd>{it.hint}</kbd>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Find & replace
function FindReplaceDialog() {
  const deck = useEditor((s) => s.deck)!;
  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const results = useMemo(() => findInDeck(deck, query, matchCase), [deck, query, matchCase]);
  const total = results.reduce((s, r) => s + r.count, 0);
  const close = () => openTool(null);
  return (
    <Modal title="Find and replace" onClose={close}>
      <div className="find-dialog">
        <label className="field">
          <span>Find</span>
          <input autoFocus value={query} onChange={(e) => { setQuery(e.target.value); setDone(null); }} placeholder="Text to find" />
        </label>
        <label className="field">
          <span>Replace with</span>
          <input value={replacement} onChange={(e) => setReplacement(e.target.value)} placeholder="New text" />
        </label>
        <label className="check">
          <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} /> Match case
        </label>
        <p className="muted small">{query ? `${total} match${total === 1 ? '' : 'es'} on ${new Set(results.map((r) => r.slideIndex)).size} slide(s)` : 'Searches text boxes, shapes, tables and speaker notes.'}</p>
        <ul className="find-results">
          {results.map((r, i) => (
            <li key={i}>
              <button
                onClick={() => {
                  const st = useEditor.getState();
                  st.setCurrentSlide(r.slideId);
                  if (r.elementId) st.select([r.elementId]);
                }}
              >
                <span className="find-slide">Slide {r.slideIndex + 1}</span>
                <span className="find-snippet">
                  <strong>{r.where}</strong> · {r.snippet}
                </span>
                <span className="find-count">{r.count}</span>
              </button>
            </li>
          ))}
        </ul>
        {done && <p className="success-text">{done}</p>}
        <div className="row gap">
          <span className="grow" />
          <button className="btn" onClick={close}>Close</button>
          <button
            className="btn primary"
            disabled={!total}
            onClick={() => {
              let n = 0;
              useEditor.getState().update((d) => void (n = replaceInDeck(d as Presentation, query, replacement, matchCase)));
              setDone(`Replaced ${n} match${n === 1 ? '' : 'es'}. Ctrl+Z undoes it.`);
            }}
          >
            Replace all
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Version history
function VersionHistoryDialog() {
  const deck = useEditor((s) => s.deck)!;
  const [versions, setVersions] = useState<VersionRecord[] | null>(null);
  const [selected, setSelected] = useState<VersionRecord | null>(null);
  const load = () => db.versions.where('deckId').equals(deck.id).reverse().sortBy('createdAt').then(setVersions);
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id]);
  const close = () => openTool(null);
  const restore = (v: VersionRecord) => {
    // Keep a copy of the current state first, so restoring can itself be undone or restored.
    void saveVersion(deck, 'Before restoring an older version');
    useEditor.getState().update((d) => {
      const keep = { id: d.id, createdAt: d.createdAt, drive: d.drive };
      Object.assign(d, structuredClone(v.deck), keep);
    });
    close();
  };
  const preview = selected ?? versions?.[0];
  return (
    <Modal title="Version history" onClose={close} wide>
      <div className="versions">
        <div className="version-list">
          <button className="btn small block" onClick={() => void saveVersion(deck, 'Saved by you').then(load)}>
            <Icon name="plus" size={14} /> Save this version now
          </button>
          {versions?.length === 0 && <p className="muted small">No versions yet. A version is saved automatically every 10 minutes while you edit.</p>}
          {versions?.map((v) => (
            <button key={v.id} className={`version-row ${preview?.id === v.id ? 'active' : ''}`} onClick={() => setSelected(v)}>
              <strong>{new Date(v.createdAt).toLocaleString()}</strong>
              <span className="muted small">
                {v.label} · {v.deck.slides.length} slides
              </span>
            </button>
          ))}
        </div>
        <div className="version-preview">
          {preview ? (
            <>
              <div className="version-slides">
                {preview.deck.slides.slice(0, 6).map((s) => (
                  <SlideThumb key={s.id} deck={preview.deck} slide={s} width={190} />
                ))}
              </div>
              <button className="btn primary" onClick={() => restore(preview)}>
                Restore this version
              </button>
            </>
          ) : (
            <p className="muted">Select a version to preview it.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Print
function PrintView() {
  const deck = useEditor((s) => s.deck)!;
  useEffect(() => {
    const done = () => useTools.setState({ printing: false });
    window.addEventListener('afterprint', done);
    // Give images a moment to decode before the print dialog opens.
    const t = setTimeout(() => window.print(), 600);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
    };
  }, []);
  const pageW = 1050; // CSS px for a landscape page; slides are scaled to fit.
  const scale = pageW / deck.size.w;
  return createPortal(
    <div className="print-root">
      <style>{`@page { size: landscape; margin: 10mm; }`}</style>
      {deck.slides.filter((s) => !s.hidden).map((s) => (
        <div key={s.id} className="print-page">
          <div style={{ width: deck.size.w * scale, height: deck.size.h * scale, overflow: 'hidden' }}>
            <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
              <SlideView deck={deck} slide={s} />
            </div>
          </div>
          {s.notes.trim() && <p className="print-notes">{s.notes}</p>}
        </div>
      ))}
    </div>,
    document.body,
  );
}

// ------------------------------------------------------------------ Toolbar: Position & Copy style
export function PositionPopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, ref, () => setOpen(false));
  const count = useEditor((s) => s.selectedIds.length);
  const align = (mode: AlignMode) => {
    const st = useEditor.getState();
    const slide = getCurrentSlide(st);
    if (!slide || !st.deck) return;
    const pos = alignPositions(slide.elements.filter((e) => st.selectedIds.includes(e.id) && !e.locked), mode, st.deck.size);
    st.updateElements(Object.keys(pos), (el) => Object.assign(el, pos[el.id]));
  };
  const btn = (mode: AlignMode, label: string, icon: string) => (
    <button className="align-btn" onClick={() => align(mode)} title={label}>
      <span>{icon}</span>
      {label}
    </button>
  );
  return (
    <div className="menu-wrap" ref={ref}>
      <button className={`tb-text-btn ${open ? 'active' : ''}`} onClick={() => setOpen((o) => !o)} title="Align, distribute and layer">
        Position
      </button>
      {open && (
        <div className="tb-pop position-pop">
          <div className="pop-title">{count > 1 ? 'Align elements' : 'Align to page'}</div>
          <div className="align-grid">
            {btn('top', 'Top', '⤒')}
            {btn('left', 'Left', '⇤')}
            {btn('middle', 'Middle', '↕')}
            {btn('center', 'Centre', '↔')}
            {btn('bottom', 'Bottom', '⤓')}
            {btn('right', 'Right', '⇥')}
          </div>
          {count >= 3 && (
            <>
              <div className="pop-title">Space evenly</div>
              <div className="align-grid">
                {btn('distributeV', 'Vertically', '☰')}
                {btn('distributeH', 'Horizontally', '⫴')}
              </div>
            </>
          )}
          <div className="pop-title">Layer</div>
          <div className="align-grid">
            <button className="align-btn" onClick={() => useEditor.getState().reorder('front')}>⇈ To front</button>
            <button className="align-btn" onClick={() => useEditor.getState().reorder('forward')}>↑ Forward</button>
            <button className="align-btn" onClick={() => useEditor.getState().reorder('back')}>⇊ To back</button>
            <button className="align-btn" onClick={() => useEditor.getState().reorder('backward')}>↓ Backward</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function CopyStyleButton() {
  const painter = useTools((s) => s.painter);
  return (
    <button
      className={`tb-text-btn ${painter ? 'active' : ''}`}
      title={painter ? 'Click another element to paste the style (Esc to cancel)' : 'Copy style'}
      onClick={() => {
        if (painter) return useTools.setState({ painter: null });
        const st = useEditor.getState();
        const el = getCurrentSlide(st)?.elements.find((e) => e.id === st.selectedIds[0]);
        if (el) useTools.setState({ painter: extractStyle(el) });
      }}
    >
      🖌 {painter ? 'Paste style…' : 'Copy style'}
    </button>
  );
}

/** Applies a copied style to the next element(s) the user selects. */
function usePainter() {
  useEffect(
    () =>
      useEditor.subscribe((s, prev) => {
        const painter = useTools.getState().painter;
        if (!painter || s.selectedIds === prev.selectedIds || !s.selectedIds.length) return;
        if (s.selectedIds.every((id) => prev.selectedIds.includes(id))) return;
        const targets = s.selectedIds.filter((id) => !prev.selectedIds.includes(id));
        useTools.setState({ painter: null });
        s.updateElements(targets, (el) => applyStyle(el as never, painter));
      }),
    [],
  );
}

/** Mount once in the editor: dialogs, print view and the style painter. */
export function ToolsHost() {
  const dialog = useTools((s) => s.dialog);
  const printing = useTools((s) => s.printing);
  usePainter();
  return (
    <>
      {dialog === 'find' && <FindReplaceDialog />}
      {dialog === 'versions' && <VersionHistoryDialog />}
      {printing && <PrintView />}
      <InsertHost />
    </>
  );
}
