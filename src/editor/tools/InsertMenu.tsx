import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { create } from 'zustand';
import { getCurrentSlide, useEditor, type ViewMode } from '../../store/editorStore';
import { useDismiss } from '../../ui/ContextMenu';
import { Modal } from '../../ui/Modal';
import { createText, uid } from '../../model/factories';
import type { Effects, Link, MediaElement, Presentation, SlideElement, TextStyle } from '../../model/types';
import { db } from '../../storage/db';
import { ASSET_PREFIX } from '../../storage/assets';
import { effectsCss, resolveBackground, textCss } from '../../render/styles';
import { useActiveTextEditor } from '../canvas/TextEditor';
import { setViewOption, toggleViewOption, useViewOptions } from '../viewOptions';
import { showNotice } from '../../io/pptx/browser';
import { TranslateDialog } from './TranslateDialog';

// ------------------------------------------------------------------ State

export type InsertDialog = 'link' | 'video' | 'audio' | 'symbol' | 'datetime' | 'wordart' | 'a11y' | 'translate' | null;

/** Which Insert/Review dialog is open, plus the text selection to act on when it closes. */
export const useInsert = create<{ dialog: InsertDialog; sel: { from: number; to: number } | null }>(() => ({ dialog: null, sel: null }));

/** Open a dialog, remembering the words selected in the text being edited (dialogs take focus). */
export function openInsert(dialog: InsertDialog) {
  const ed = useActiveTextEditor.getState().editor;
  const editing = !!useEditor.getState().editingId && ed && !ed.isDestroyed;
  useInsert.setState({ dialog, sel: editing ? { from: ed.state.selection.from, to: ed.state.selection.to } : null });
}
const closeInsert = () => useInsert.setState({ dialog: null, sel: null });

/** The text editor that was active when the dialog opened, if it is still editing. */
function liveEditor() {
  const ed = useActiveTextEditor.getState().editor;
  return useEditor.getState().editingId && ed && !ed.isDestroyed ? ed : null;
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Type text at the caret if a text box is being edited, otherwise add it as a new text box. */
function insertText(text: string, name = 'Text') {
  const ed = liveEditor();
  const sel = useInsert.getState().sel;
  if (ed) {
    const chain = ed.chain().focus();
    if (sel) chain.setTextSelection(sel);
    chain.insertContent(escapeHtml(text)).run();
    return;
  }
  const st = useEditor.getState();
  const deck = st.deck;
  if (!deck) return;
  const fontSize = Math.round(deck.size.w / 32);
  const w = Math.min(deck.size.w * 0.7, Math.max(fontSize * 2, text.length * fontSize * 0.62));
  const h = Math.round(fontSize * 1.6);
  st.addElement(
    createText(deck.theme, {
      name,
      html: `<p>${escapeHtml(text)}</p>`,
      x: Math.round((deck.size.w - w) / 2),
      y: Math.round((deck.size.h - h) / 2),
      w: Math.round(w),
      h,
      style: { fontSize, align: 'center' },
    }),
  );
}

// ------------------------------------------------------------------ Menus

type Item = { icon: string; label: string; hint?: string; checked?: boolean; onClick: () => void; separator?: boolean };

function Menu({ label, items, title }: { label: string; title: string; items: Item[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, ref, () => setOpen(false));
  return (
    <div className="menu-wrap" ref={ref}>
      <button
        className="tb-home file-btn"
        title={title}
        aria-haspopup="menu"
        aria-expanded={open}
        // Keep the text caret where it is, so Insert → Symbol types at the caret.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
      </button>
      {open && (
        <div className="dropdown file-menu" role="menu">
          {items.map((it) =>
            it.separator ? (
              <div key={it.label} className="dd-section">{it.label}</div>
            ) : (
              <button
                key={it.label}
                role={it.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
                aria-checked={it.checked}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setOpen(false);
                  it.onClick();
                }}
              >
                <span className="fm-icon" aria-hidden="true">{it.checked === undefined ? it.icon : it.checked ? '☑' : '☐'}</span>
                <span className="grow">{it.label}</span>
                {it.hint && <kbd>{it.hint}</kbd>}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

const sep = (label: string): Item => ({ icon: '', label, separator: true, onClick: () => undefined });

/** PowerPoint's Insert tab, as a menu. */
export function InsertMenu() {
  const items: Item[] = [
    { icon: '🔤', label: 'Text box', onClick: () => insertText('Add your text', 'Text box') },
    { icon: '🔗', label: 'Link…', hint: 'Ctrl+K', onClick: () => openInsert('link') },
    { icon: '🎬', label: 'Video…', onClick: () => openInsert('video') },
    { icon: '🔊', label: 'Audio…', onClick: () => openInsert('audio') },
    { icon: 'Ω', label: 'Symbol…', onClick: () => openInsert('symbol') },
    { icon: '📅', label: 'Date & time…', onClick: () => openInsert('datetime') },
    { icon: '🅰️', label: 'WordArt…', onClick: () => openInsert('wordart') },
    { icon: '#️⃣', label: 'Slide number', onClick: () => insertText('{{page}}', 'Slide number') },
  ];
  return <Menu label="Insert" title="Insert links, video, audio, symbols, date & time, WordArt" items={items} />;
}

/** PowerPoint's View tab: views, gridlines, guides, Selection Pane. */
export function ViewMenu() {
  const opts = useViewOptions();
  const view = useEditor((s) => s.view);
  const setView = (v: ViewMode) => useEditor.getState().setView(v);
  const items: Item[] = [
    sep('Presentation views'),
    { icon: '🖼️', label: 'Normal', checked: view === 'normal', onClick: () => setView('normal') },
    { icon: '▦', label: 'Slide Sorter', checked: view === 'sorter', onClick: () => setView('sorter') },
    { icon: '☰', label: 'Outline View', checked: view === 'outline', onClick: () => setView('outline') },
    { icon: '🧩', label: 'Slide Master', checked: view === 'master', onClick: () => setView(view === 'master' ? 'normal' : 'master') },
    sep('Show'),
    { icon: '#', label: 'Gridlines', checked: opts.gridlines, onClick: () => toggleViewOption('gridlines') },
    { icon: '#', label: 'Snap to grid', checked: opts.snapToGrid, onClick: () => toggleViewOption('snapToGrid') },
    { icon: '+', label: 'Guides', checked: opts.guides, onClick: () => toggleViewOption('guides') },
    { icon: '☰', label: 'Selection Pane', checked: opts.selectionPane, onClick: () => toggleViewOption('selectionPane') },
  ];
  return <Menu label="View" title="Views, gridlines, guides and the Selection Pane" items={items} />;
}

/** PowerPoint's Review tab: spelling and the accessibility checker. */
export function ReviewMenu() {
  const spell = useViewOptions((s) => s.spellcheck);
  const items: Item[] = [
    { icon: '✓', label: 'Check spelling as you type', checked: spell, onClick: () => setViewOption('spellcheck', !spell) },
    { icon: '♿', label: 'Check accessibility…', onClick: () => openInsert('a11y') },
    { icon: '🌐', label: 'Translate slides…', onClick: () => openInsert('translate') },
  ];
  return <Menu label="Review" title="Spelling, accessibility and translation" items={items} />;
}

/** Toolbar button for links on the selected object or words. */
export function LinkButton() {
  const has = useEditor((s) => {
    const slide = getCurrentSlide(s);
    return !!slide?.elements.find((e) => s.selectedIds.includes(e.id))?.link;
  });
  return (
    <button className={`tb-text-btn ${has ? 'active' : ''}`} title="Add a link (Ctrl+K)" onMouseDown={(e) => e.preventDefault()} onClick={() => openInsert('link')}>
      🔗 Link
    </button>
  );
}

// ------------------------------------------------------------------ Host

export function InsertHost() {
  const dialog = useInsert((s) => s.dialog);
  if (!dialog) return null;
  if (dialog === 'link') return <LinkDialog />;
  if (dialog === 'video' || dialog === 'audio') return <MediaDialog kind={dialog} />;
  if (dialog === 'symbol') return <SymbolDialog />;
  if (dialog === 'datetime') return <DateTimeDialog />;
  if (dialog === 'wordart') return <WordArtDialog />;
  if (dialog === 'translate') return <TranslateDialog onClose={closeInsert} />;
  return <AccessibilityDialog />;
}

// ------------------------------------------------------------------ Link

/** Turn what the user typed into a safe web or mail link, or null. */
export function normalizeUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^(https?:|mailto:|tel:)/i.test(v)) return v;
  if (/^[a-z][\w+.-]*:/i.test(v)) return null; // javascript:, data: … are refused
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `mailto:${v}`;
  return `https://${v}`;
}

function LinkDialog() {
  const st = useEditor.getState();
  const deck = st.deck!;
  const sel = useInsert.getState().sel;
  const ed = liveEditor();
  const textSelected = !!ed && !!sel && sel.from !== sel.to;
  const target = getCurrentSlide(st)?.elements.find((e) => st.selectedIds.includes(e.id));
  const existing = target?.link;
  const textHref = textSelected ? (ed!.getAttributes('link').href as string | undefined) : undefined;

  const [tab, setTab] = useState<'web' | 'place'>(existing && existing.kind !== 'url' ? 'place' : 'web');
  const [url, setUrl] = useState(textHref ?? (existing?.kind === 'url' ? existing.href : ''));
  const [place, setPlace] = useState<string>(existing?.kind === 'slide' ? existing.slideId : existing?.kind === 'nav' ? `nav:${existing.to}` : '');
  const href = normalizeUrl(url);

  const apply = (link: Link | null) => {
    if (textSelected && (!link || link.kind === 'url')) {
      const chain = ed!.chain().focus().setTextSelection(sel!);
      if (link?.kind === 'url') chain.extendMarkRange('link').setLink({ href: link.href }).run();
      else chain.extendMarkRange('link').unsetLink().run();
    } else if (target) {
      st.updateElements([target.id], (el) => void (el.link = link ?? undefined));
    } else {
      showNotice('Select an object or some words first', ['Then add the link.'], 'info');
    }
    closeInsert();
  };

  const placeLink = (): Link | null => {
    if (!place) return null;
    if (place.startsWith('nav:')) return { kind: 'nav', to: place.slice(4) as 'next' | 'prev' | 'first' | 'last' };
    return { kind: 'slide', slideId: place };
  };

  return (
    <Modal title="Insert link" onClose={closeInsert}>
      <div className="insert-dialog">
        <p className="muted small">
          {textSelected ? 'The link goes on the selected words.' : target ? `The link goes on “${target.name}”. In the slide show, click it to follow the link.` : 'Select an object or some words first.'}
        </p>
        <div className="seg">
          <button className={tab === 'web' ? 'active' : ''} onClick={() => setTab('web')}>Web page or email</button>
          <button className={tab === 'place' ? 'active' : ''} onClick={() => setTab('place')} disabled={textSelected}>Place in this presentation</button>
        </div>
        {tab === 'web' ? (
          <label className="field">
            <span>Address</span>
            <input autoFocus value={url} placeholder="https://example.com or name@example.com" onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && href && apply({ kind: 'url', href })} />
            {url && !href && <span className="error small">That kind of link isn’t allowed.</span>}
          </label>
        ) : (
          <div className="place-list" role="listbox" aria-label="Slide to link to">
            {(['first', 'last', 'next', 'prev'] as const).map((n) => (
              <button key={n} role="option" aria-selected={place === `nav:${n}`} className={place === `nav:${n}` ? 'active' : ''} onClick={() => setPlace(`nav:${n}`)}>
                {{ first: 'First slide', last: 'Last slide', next: 'Next slide', prev: 'Previous slide' }[n]}
              </button>
            ))}
            {deck.slides.map((s, i) => (
              <button key={s.id} role="option" aria-selected={place === s.id} className={place === s.id ? 'active' : ''} onClick={() => setPlace(s.id)}>
                {i + 1}. {slideTitle(s) || 'Untitled slide'}
              </button>
            ))}
          </div>
        )}
        <div className="row gap">
          {(existing || textHref) && (
            <button className="btn ghost" onClick={() => apply(null)}>
              Remove link
            </button>
          )}
          <span className="grow" />
          <button className="btn" onClick={closeInsert}>Cancel</button>
          <button className="btn primary" disabled={tab === 'web' ? !href : !place || (!target && !textSelected)} onClick={() => apply(tab === 'web' ? { kind: 'url', href: href! } : placeLink())}>
            Insert link
          </button>
        </div>
      </div>
    </Modal>
  );
}

function slideTitle(s: Presentation['slides'][number]): string {
  const el = s.elements.find((e) => e.type === 'text' && e.placeholder === 'title') ?? s.elements.find((e) => e.type === 'text');
  return el && el.type === 'text' ? el.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) : '';
}

// ------------------------------------------------------------------ Video & audio

const MAX_MEDIA_MB = 200;

function mediaSize(url: string, kind: 'video' | 'audio'): Promise<{ w: number; h: number }> {
  if (kind === 'audio') return Promise.resolve({ w: 0, h: 0 });
  return new Promise((resolve) => {
    const v = document.createElement('video');
    const done = (w: number, h: number) => resolve({ w: w || 1280, h: h || 720 });
    v.preload = 'metadata';
    v.onloadedmetadata = () => done(v.videoWidth, v.videoHeight);
    v.onerror = () => done(1280, 720);
    setTimeout(() => done(1280, 720), 4000);
    v.src = url;
  });
}

async function addMedia(kind: 'video' | 'audio', src: string, previewUrl: string, name: string) {
  const st = useEditor.getState();
  const deck = st.deck;
  if (!deck) return;
  const { w: nw, h: nh } = await mediaSize(previewUrl, kind);
  let w: number, h: number;
  if (kind === 'video') {
    const s = Math.min((deck.size.w * 0.6) / nw, (deck.size.h * 0.6) / nh);
    w = Math.round(nw * s);
    h = Math.round(nh * s);
  } else {
    w = Math.round(deck.size.w * 0.32);
    h = Math.round(deck.size.h * 0.09);
  }
  const el: MediaElement = {
    id: uid(),
    name,
    type: kind,
    src,
    x: Math.round((deck.size.w - w) / 2),
    y: Math.round((deck.size.h - h) / 2),
    w,
    h,
    rotation: 0,
    opacity: 1,
    autoplay: false,
    loop: false,
  };
  st.addElement(el);
}

function MediaDialog({ kind }: { kind: 'video' | 'audio' }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = kind === 'video' ? 'video' : 'audio';
  const href = normalizeUrl(url);

  const fromFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith(`${kind}/`)) return setError(`That isn’t ${kind === 'video' ? 'a video' : 'an audio'} file.`);
    if (file.size > MAX_MEDIA_MB * 1024 * 1024) return setError(`Please pick a file under ${MAX_MEDIA_MB} MB.`);
    setBusy(true);
    try {
      const id = uid();
      await db.assets.put({ id, blob: file, name: file.name, type: file.type, createdAt: Date.now() });
      const preview = URL.createObjectURL(file);
      await addMedia(kind, ASSET_PREFIX + id, preview, file.name.replace(/\.[^.]+$/, ''));
      closeInsert();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Insert ${label}`} onClose={closeInsert}>
      <div className="insert-dialog">
        <button className="btn primary big" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? 'Adding…' : `Upload ${label} from this device`}
        </button>
        <input ref={fileRef} type="file" hidden accept={kind === 'video' ? 'video/mp4,video/webm,video/ogg,video/quicktime' : 'audio/*'} onChange={(e) => void fromFile(e.target.files?.[0])} />
        <span className="muted small">
          {kind === 'video' ? 'MP4 or WebM' : 'MP3, WAV, M4A or OGG'}, up to {MAX_MEDIA_MB} MB. It is kept in this browser and saved in project files. It plays in the slide show.
        </span>
        <div className="dd-section">Or link to a file on the web</div>
        <label className="field">
          <span>Address of a .{kind === 'video' ? 'mp4' : 'mp3'} file</span>
          <input value={url} placeholder={`https://example.com/clip.${kind === 'video' ? 'mp4' : 'mp3'}`} onChange={(e) => setUrl(e.target.value)} />
        </label>
        {error && <p className="error small">{error}</p>}
        <div className="row gap">
          <span className="grow" />
          <button className="btn" onClick={closeInsert}>Cancel</button>
          <button
            className="btn primary"
            disabled={!href || busy || !/^https?:/.test(href)}
            onClick={() => {
              setBusy(true);
              void addMedia(kind, href!, href!, decodeURIComponent(href!.split('/').pop() || label).replace(/\.[^.]+$/, '')).then(closeInsert);
            }}
          >
            Insert
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Symbols

export const SYMBOLS: Record<string, string> = {
  Common: '©®™°±×÷•…–—‘’“”«»§¶†‡‰№℃℉',
  Math: '≠≈≤≥∞√∛∑∏∫∂∆∇∈∉⊂⊃∪∩∧∨¬∀∃∅∝∠⊥∥≡⇒⇔π',
  Greek: 'αβγδεζηθικλμνξοπρστυφχψωΓΔΘΛΞΠΣΦΨΩ',
  Arrows: '←↑→↓↔↕↖↗↘↙⇐⇑⇒⇓⇔↩↪↻↺➜➔➤',
  Fractions: '½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞',
  'Super & sub': '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎',
  Currency: '$€£¥₹₱₩₽₺₫₦฿¢₿',
  Shapes: '■□▪▫▲△▶▷▼▽◀◁◆◇○●◎★☆♠♣♥♦✓✔✗✘☐☑☒',
};

function SymbolDialog() {
  const [cat, setCat] = useState('Common');
  const [recent, setRecent] = useState<string[]>([]);
  const pick = (ch: string) => {
    insertText(ch, 'Symbol');
    setRecent((r) => [ch, ...r.filter((x) => x !== ch)].slice(0, 12));
  };
  return (
    <Modal title="Symbol" onClose={closeInsert}>
      <div className="insert-dialog">
        <div className="seg wrap">
          {Object.keys(SYMBOLS).map((c) => (
            <button key={c} className={cat === c ? 'active' : ''} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <div className="symbol-grid">
          {Array.from(SYMBOLS[cat]).map((ch) => (
            <button key={ch} title={`U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(ch)}>
              {ch}
            </button>
          ))}
        </div>
        {recent.length > 0 && <p className="muted small">Inserted: {recent.join(' ')}</p>}
        <div className="row gap">
          <span className="muted small grow">Symbols go where the text cursor is, or into a new text box.</span>
          <button className="btn primary" onClick={closeInsert}>Done</button>
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Date & time

export function dateFormats(d = new Date(), locale?: string): string[] {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o).format(d);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return Array.from(
    new Set([
      f({ dateStyle: 'short' }),
      f({ dateStyle: 'full' }),
      f({ dateStyle: 'long' }),
      f({ dateStyle: 'medium' }),
      iso,
      f({ month: 'long', year: 'numeric' }),
      f({ timeStyle: 'short' }),
      f({ dateStyle: 'short', timeStyle: 'short' }),
      f({ dateStyle: 'long', timeStyle: 'short' }),
    ]),
  );
}

function DateTimeDialog() {
  const formats = useMemo(() => dateFormats(), []);
  const [choice, setChoice] = useState(formats[0]);
  return (
    <Modal title="Date & time" onClose={closeInsert}>
      <div className="insert-dialog">
        <div className="place-list" role="listbox" aria-label="Date format">
          {formats.map((t) => (
            <button key={t} role="option" aria-selected={choice === t} className={choice === t ? 'active' : ''} onClick={() => setChoice(t)} onDoubleClick={() => (insertText(t, 'Date'), closeInsert())}>
              {t}
            </button>
          ))}
        </div>
        <div className="row gap">
          <span className="grow" />
          <button className="btn" onClick={closeInsert}>Cancel</button>
          <button className="btn primary" onClick={() => (insertText(choice, 'Date'), closeInsert())}>Insert</button>
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ WordArt

export const WORDART: { name: string; style: Partial<TextStyle>; effects?: Effects }[] = [
  { name: 'Purple with shadow', style: { color: '#7c3aed', fontFamily: 'Montserrat' }, effects: { shadow: { x: 0, y: 8, blur: 18, color: 'rgba(0,0,0,0.3)' } } },
  { name: 'White with outline', style: { color: '#ffffff', fontFamily: 'Poppins', outline: { color: '#111827', width: 4 } } },
  { name: 'Gold glow', style: { color: '#f59e0b', fontFamily: 'Playfair Display', outline: { color: '#92400e', width: 2 } }, effects: { glow: { radius: 18, color: '#fde68a' } } },
  { name: 'Neon', style: { color: '#22d3ee', fontFamily: 'Montserrat' }, effects: { glow: { radius: 24, color: '#06b6d4' } } },
  { name: 'Blue reflection', style: { color: '#2563eb', fontFamily: 'Poppins' }, effects: { reflection: { distance: 4, opacity: 0.55 } } },
  { name: 'Retro hard shadow', style: { color: '#ef4444', fontFamily: 'Fredoka', outline: { color: '#7f1d1d', width: 2 } }, effects: { shadow: { x: 10, y: 10, blur: 0, color: '#1e3a8a' } } },
  { name: 'Hollow outline', style: { color: 'transparent', fontFamily: 'Montserrat', outline: { color: '#7c3aed', width: 4 } } },
  { name: '3-D tilt', style: { color: '#0f766e', fontFamily: 'Montserrat' }, effects: { rotate3d: { x: 25, y: 0, perspective: 900 }, shadow: { x: 0, y: 14, blur: 10, color: 'rgba(0,0,0,0.35)' } } },
];

function WordArtDialog() {
  const deck = useEditor((s) => s.deck)!;
  const [text, setText] = useState('Your text here');
  const add = (i: number) => {
    const wa = WORDART[i];
    const fontSize = Math.round(deck.size.w / 14);
    const w = Math.round(Math.min(deck.size.w * 0.85, Math.max(fontSize * 3, text.length * fontSize * 0.62)));
    const h = Math.round(fontSize * 1.5);
    useEditor.getState().addElement({
      ...createText(deck.theme, {
        name: 'WordArt',
        html: `<p>${escapeHtml(text || 'WordArt')}</p>`,
        x: Math.round((deck.size.w - w) / 2),
        y: Math.round((deck.size.h - h) / 2),
        w,
        h,
        style: { fontSize, bold: true, align: 'center', verticalAlign: 'middle', lineHeight: 1.1, ...wa.style },
      }),
      effects: wa.effects,
    });
    closeInsert();
  };
  return (
    <Modal title="WordArt" onClose={closeInsert} wide>
      <div className="insert-dialog">
        <label className="field">
          <span>Text</span>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={80} />
        </label>
        <div className="wordart-grid">
          {WORDART.map((wa, i) => {
            const style: CSSProperties = { ...textCss({ fontFamily: 'Inter', fontSize: 40, color: '#111827', align: 'center', verticalAlign: 'middle', lineHeight: 1.1, letterSpacing: 0, bold: true, ...wa.style }), ...effectsCss(wa.effects) };
            return (
              <button key={wa.name} title={wa.name} aria-label={wa.name} onClick={() => add(i)}>
                <span className="wordart-sample" style={style}>Aa</span>
                <span className="muted small">{wa.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Accessibility checker

export interface A11yIssue {
  level: 'error' | 'warning';
  kind: 'alt' | 'title' | 'contrast' | 'duplicateTitle';
  slideId: string;
  slideIndex: number;
  elementId?: string;
  message: string;
}

const NEEDS_ALT = new Set<SlideElement['type']>(['image', 'video', 'chart', 'icon', 'smartart', 'drawing']);

function hexToRgb(c: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(c.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance([r, g, b]: [number, number, number]) {
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}
/** WCAG contrast ratio of two #rrggbb colours, or null if either can't be read. */
export function contrastRatio(a: string, b: string): number | null {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  if (!x || !y) return null;
  const [l1, l2] = [luminance(x), luminance(y)].sort((p, q) => q - p);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** PowerPoint-style accessibility checks: alt text, slide titles, duplicate titles, text contrast. */
export function checkAccessibility(deck: Presentation): A11yIssue[] {
  const issues: A11yIssue[] = [];
  const titles = new Map<string, number>();
  deck.slides.forEach((slide, i) => {
    if (slide.hidden) return;
    const base = { slideId: slide.id, slideIndex: i };
    for (const el of slide.elements) {
      if (NEEDS_ALT.has(el.type) && !el.alt?.trim() && !(el.type === 'image' && !el.src)) {
        issues.push({ ...base, level: 'error', kind: 'alt', elementId: el.id, message: `“${el.name}” has no alternative text.` });
      }
    }
    const title = slide.elements.find((e) => e.type === 'text' && e.placeholder === 'title');
    const titleText = title && title.type === 'text' ? title.html.replace(/<[^>]+>/g, '').trim() : '';
    if (!titleText) issues.push({ ...base, level: 'warning', kind: 'title', message: 'The slide has no title.' });
    else {
      const key = titleText.toLowerCase();
      if (titles.has(key)) issues.push({ ...base, level: 'warning', kind: 'duplicateTitle', elementId: title!.id, message: `Same title as slide ${titles.get(key)! + 1}: “${titleText.slice(0, 40)}”.` });
      else titles.set(key, i);
    }
    const bg = resolveBackground(deck, slide);
    const bgColor = bg?.kind === 'solid' ? bg.color : bg?.kind === 'gradient' ? bg.stops[0]?.color : bg?.kind === 'pattern' ? bg.bg : bg ? undefined : '#ffffff';
    if (bgColor) {
      for (const el of slide.elements) {
        if (el.type !== 'text' || !el.html.replace(/<[^>]+>/g, '').trim()) continue;
        const ratio = contrastRatio(el.style.color, bgColor);
        const large = el.style.fontSize >= 48 || (el.style.bold && el.style.fontSize >= 38);
        if (ratio !== null && ratio < (large ? 3 : 4.5)) {
          issues.push({ ...base, level: 'warning', kind: 'contrast', elementId: el.id, message: `“${el.name}” is hard to read against the background (contrast ${ratio.toFixed(1)}:1).` });
        }
      }
    }
  });
  return issues;
}

function AccessibilityDialog() {
  const deck = useEditor((s) => s.deck)!;
  const issues = useMemo(() => checkAccessibility(deck), [deck]);
  const [alts, setAlts] = useState<Record<string, string>>({});
  const goTo = (i: A11yIssue) => {
    const st = useEditor.getState();
    st.setCurrentSlide(i.slideId);
    if (i.elementId) st.select([i.elementId]);
  };
  const saveAlt = (i: A11yIssue) => {
    const text = alts[i.elementId!]?.trim();
    if (!text) return;
    useEditor.getState().update((d) => {
      const el = d.slides.find((s) => s.id === i.slideId)?.elements.find((e) => e.id === i.elementId);
      if (el) el.alt = text;
    });
  };
  const errors = issues.filter((i) => i.level === 'error').length;
  return (
    <Modal title="Accessibility checker" onClose={closeInsert} wide>
      <div className="insert-dialog">
        {issues.length === 0 ? (
          <p className="a11y-ok">✓ No problems found. People using screen readers should find this presentation easy to follow.</p>
        ) : (
          <p className="muted">
            {errors} error{errors === 1 ? '' : 's'} and {issues.length - errors} warning{issues.length - errors === 1 ? '' : 's'}. Fixing them helps people who use screen readers or have low vision.
          </p>
        )}
        <ul className="a11y-list">
          {issues.map((i, n) => (
            <li key={n} className={i.level}>
              <span className="a11y-badge">{i.level === 'error' ? 'Error' : 'Warning'}</span>
              <span className="grow">
                <strong>Slide {i.slideIndex + 1}</strong> · {i.message}
                {i.kind === 'alt' && (
                  <span className="row gap a11y-fix">
                    <input placeholder="Describe the picture, e.g. “Children planting a tree”" value={alts[i.elementId!] ?? ''} onChange={(e) => setAlts((a) => ({ ...a, [i.elementId!]: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && saveAlt(i)} />
                    <button className="btn small primary" disabled={!alts[i.elementId!]?.trim()} onClick={() => saveAlt(i)}>Save</button>
                  </span>
                )}
                {i.kind === 'title' && <span className="muted small"> Add a title to the slide (it can be small or placed off to the side).</span>}
                {i.kind === 'contrast' && <span className="muted small"> Use a darker or lighter text colour.</span>}
              </span>
              <button className="btn small" onClick={() => goTo(i)}>Go to</button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
