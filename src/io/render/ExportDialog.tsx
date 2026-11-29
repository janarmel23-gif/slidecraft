import { useState } from 'react';
import { create } from 'zustand';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { Modal } from '../../ui/Modal';
import { downloadBlob, safeFilename } from '../projectFile';
import { showNotice } from '../pptx/browser';
import type { Slide } from '../../model/types';

export type ExportKind = 'pdf' | 'png' | 'jpg' | 'html';

export const useExport = create<{ kind: ExportKind | null; selection?: boolean }>(() => ({ kind: null }));
/** Open an export dialog; `selection` starts PNG/JPG on "Selected elements". */
export const openExport = (kind: ExportKind | null, opts: { selection?: boolean } = {}) => useExport.setState({ kind, selection: !!opts.selection });

const TITLES: Record<ExportKind, string> = {
  pdf: 'Download PDF',
  png: 'Download PNG images',
  jpg: 'Download JPG images',
  html: 'Share as a web page (.html)',
};

/** "1-3, 5" → zero-based slide indexes (invalid parts are ignored). */
export function parseRange(text: string, count: number): number[] {
  const out = new Set<number>();
  for (const part of text.split(',')) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (i >= 1 && i <= count) out.add(i - 1);
  }
  return [...out].sort((x, y) => x - y);
}

function ExportDialog({ kind, startWithSelection }: { kind: ExportKind; startWithSelection?: boolean }) {
  const deck = useEditor((s) => s.deck)!;
  const currentId = useEditor((s) => s.currentSlideId);
  const current = useEditor(getCurrentSlide);
  const selectedIds = useEditor((s) => s.selectedIds);
  const selection = (current?.elements ?? []).filter((e) => selectedIds.includes(e.id));
  const isImage = kind === 'png' || kind === 'jpg';
  const [which, setWhich] = useState<'all' | 'current' | 'range' | 'selection'>(
    isImage && startWithSelection && selection.length ? 'selection' : kind === 'pdf' || kind === 'html' ? 'all' : 'current',
  );
  const [range, setRange] = useState(`1-${deck.slides.length}`);
  const [quality, setQuality] = useState(kind === 'pdf' ? 1 : 2);
  const [notes, setNotes] = useState(false);
  const [transparent, setTransparent] = useState(!!startWithSelection);
  const [skipHidden, setSkipHidden] = useState(true);
  const [busy, setBusy] = useState('');
  const close = () => openExport(null);

  const pick = (): Slide[] => {
    let list: Slide[];
    if (which === 'current') list = deck.slides.filter((s) => s.id === currentId);
    else if (which === 'range') list = parseRange(range, deck.slides.length).map((i) => deck.slides[i]);
    else list = deck.slides;
    return which === 'all' && skipHidden ? list.filter((s) => !s.hidden) : list;
  };

  const progress = (i: number, n: number) => setBusy(`Rendering slide ${i + 1} of ${n}…`);
  const run = async () => {
    const name = safeFilename(deck.title);
    if (isImage && which === 'selection') {
      if (!selection.length) return showNotice('Nothing selected', ['Select an element on the slide, then download again.'], 'info');
      setBusy('Rendering the selection…');
      try {
        const { exportSelectionImage } = await import('./rasterize');
        const blob = await exportSelectionImage(deck, selection, kind, { pixelRatio: quality, transparent });
        const label = selection.length === 1 ? safeFilename(selection[0].name || 'element') : 'selection';
        downloadBlob(blob, `${name}-${label}.${kind}`);
        showNotice('Image downloaded');
        close();
      } catch (e) {
        showNotice('Export failed', [e instanceof Error ? e.message : String(e)], 'info');
      } finally {
        setBusy('');
      }
      return;
    }
    const slides = pick();
    if (kind !== 'html' && !slides.length) return showNotice('No slides to export', ['Check the slide numbers you typed.'], 'info');
    setBusy(kind === 'html' ? 'Packing the presentation…' : `Rendering ${slides.length} slide${slides.length === 1 ? '' : 's'}…`);
    try {
      if (kind === 'html') {
        const { exportHtmlPlayer } = await import('../htmlExport');
        downloadBlob(await exportHtmlPlayer(deck), `${name}.html`);
        showNotice('Web page downloaded', ['Send the .html file to anyone, or upload it to any web host (GitHub Pages, Google Sites, an LMS). It opens in any browser, with animations.']);
      } else if (kind === 'pdf') {
        const { exportPdf } = await import('./rasterize');
        downloadBlob(await exportPdf(deck, slides, { notes, pixelRatio: quality, onProgress: progress }), `${name}.pdf`);
        showNotice('PDF downloaded');
      } else {
        const { exportImages } = await import('./rasterize');
        const { blob, ext } = await exportImages(deck, slides, kind, { pixelRatio: quality, transparent, onProgress: progress });
        downloadBlob(blob, ext === 'zip' ? `${name}-${kind}.zip` : `${name}-slide-${deck.slides.indexOf(slides[0]) + 1}.${ext}`);
        showNotice(ext === 'zip' ? `${slides.length} images downloaded (.zip)` : 'Image downloaded');
      }
      close();
    } catch (e) {
      showNotice('Export failed', [e instanceof Error ? e.message : String(e)], 'info');
    } finally {
      setBusy('');
    }
  };

  const w = deck.size.w * quality;
  const h = deck.size.h * quality;
  return (
    <Modal title={TITLES[kind]} onClose={close}>
      <div className="export-dialog">
        {kind !== 'html' && (
          <>
            <fieldset className="export-field">
              <legend>Slides</legend>
              <label><input type="radio" checked={which === 'all'} onChange={() => setWhich('all')} /> All slides</label>
              <label><input type="radio" checked={which === 'current'} onChange={() => setWhich('current')} /> Current slide</label>
              {isImage && (
                <label className={selection.length ? undefined : 'muted'} title={selection.length ? undefined : 'Select an element on the slide first'}>
                  <input type="radio" disabled={!selection.length} checked={which === 'selection'} onChange={() => setWhich('selection')} />{' '}
                  {selection.length > 1 ? `Selected elements (${selection.length})` : 'Selected element only'}
                  {!selection.length && <span className="small"> · select one on the slide first</span>}
                </label>
              )}
              <label className="row gap">
                <input type="radio" checked={which === 'range'} onChange={() => setWhich('range')} /> Slides
                <input className="export-range" value={range} aria-label="Slide numbers, for example 1-3, 5" onFocus={() => setWhich('range')} onChange={(e) => setRange(e.target.value)} />
              </label>
              {which === 'all' && <label><input type="checkbox" checked={skipHidden} onChange={(e) => setSkipHidden(e.target.checked)} /> Skip hidden slides</label>}
            </fieldset>
            <fieldset className="export-field">
              <legend>Quality</legend>
              <div className="seg">
                {[1, 2, 3].map((q) => (
                  <button key={q} className={quality === q ? 'active' : ''} onClick={() => setQuality(q)}>
                    {q === 1 ? 'Standard' : q === 2 ? 'High' : 'Print'}
                  </button>
                ))}
              </div>
              <span className="muted small">{which === 'selection' ? `${quality}× the element's size on the slide` : `${w} × ${h} px per slide`}</span>
            </fieldset>
          </>
        )}
        {kind === 'pdf' && <label><input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} /> Add a notes page after slides that have speaker notes</label>}
        {kind === 'png' && <label><input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} /> Transparent background</label>}
        {kind === 'html' && (
          <p className="muted">
            Creates one file that plays this presentation in any browser, with transitions and animations, no account needed. Pictures are packed inside the file. Hidden slides are skipped.
          </p>
        )}
        <div className="row gap">
          <span className="grow muted small" role="status">{busy}</span>
          <button className="btn" onClick={close}>Cancel</button>
          <button className="btn primary" disabled={!!busy} onClick={() => void run()}>
            {busy ? 'Working…' : 'Download'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function ExportHost() {
  const kind = useExport((s) => s.kind);
  const selection = useExport((s) => s.selection);
  return kind ? <ExportDialog key={`${kind}-${selection}`} kind={kind} startWithSelection={selection} /> : null;
}
