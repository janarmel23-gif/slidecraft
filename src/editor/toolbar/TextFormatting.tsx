import { useRef, useState, type ReactNode } from 'react';
import { useDismiss } from '../../ui/ContextMenu';
import { useEditor } from '../../store/editorStore';
import type { Effects, SlideElement, TextStyle } from '../../model/types';
import type { Editor } from '@tiptap/react';
import { CASE_LABELS, changeCaseInEditor, changeCaseInHtml, clearFormattingInHtml, type CaseMode } from '../canvas/textMarks';

/** Small text button that keeps focus in the text editor (so the selection stays formatted). */
function TBtn({ title, active, onClick, children, disabled }: { title: string; active?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      className={`tb-btn text ${active ? 'active' : ''}`}
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function usePop() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, ref, () => setOpen(false));
  return { open, setOpen, ref };
}

const HIGHLIGHTS = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#fed7aa', '#e9d5ff', '#d1d5db'];

/** Buttons that act on the selected words while typing: lists, indents, x², x₂, highlight. */
export function TypingControls({ editor }: { editor: Editor }) {
  const hl = usePop();
  const inList = editor.isActive('bulletList') || editor.isActive('orderedList');
  return (
    <>
      <TBtn title="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        1.
      </TBtn>
      <TBtn title="Decrease list level (Shift+Tab)" disabled={!inList} onClick={() => editor.chain().focus().liftListItem('listItem').run()}>
        ⇤
      </TBtn>
      <TBtn title="Increase list level (Tab)" disabled={!inList} onClick={() => editor.chain().focus().sinkListItem('listItem').run()}>
        ⇥
      </TBtn>
      <TBtn title="Superscript (Ctrl+.)" active={editor.isActive('superscript')} onClick={() => editor.chain().focus().toggleMark('superscript').run()}>
        x²
      </TBtn>
      <TBtn title="Subscript (Ctrl+,)" active={editor.isActive('subscript')} onClick={() => editor.chain().focus().toggleMark('subscript').run()}>
        x₂
      </TBtn>
      <div className="menu-wrap" ref={hl.ref}>
        <TBtn title="Text highlight colour" active={editor.isActive('highlight') || hl.open} onClick={() => hl.setOpen((o) => !o)}>
          <span className="hl-icon">ab</span>
        </TBtn>
        {hl.open && (
          <div className="tb-pop hl-pop">
            <div className="pop-title">Highlight</div>
            <div className="swatch-row">
              {HIGHLIGHTS.map((c) => (
                <button
                  key={c}
                  className="swatch"
                  style={{ background: c }}
                  title={c}
                  aria-label={`Highlight ${c}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    editor.chain().focus().setMark('highlight', { color: c }).run();
                    hl.setOpen(false);
                  }}
                />
              ))}
            </div>
            <button
              className="btn small"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                editor.chain().focus().unsetMark('highlight').run();
                hl.setOpen(false);
              }}
            >
              No highlight
            </button>
          </div>
        )}
      </div>
    </>
  );
}

const LINE_SPACING = [1, 1.15, 1.3, 1.5, 2, 2.5, 3];
const CHAR_SPACING: { label: string; em: number }[] = [
  { label: 'Very tight', em: -0.06 },
  { label: 'Tight', em: -0.03 },
  { label: 'Normal', em: 0 },
  { label: 'Loose', em: 0.06 },
  { label: 'Very loose', em: 0.15 },
];

/**
 * "Aa" menu: Change case, line spacing, character spacing, columns and clear formatting
 * (PowerPoint's Home → Font and Paragraph extras).
 */
export function TextMoreMenu({ ids, style, editor }: { ids: string[]; style: TextStyle; editor: Editor | null }) {
  const pop = usePop();
  const st = useEditor.getState;
  const setStyle = (patch: Partial<TextStyle>, key?: string) =>
    st().updateElements(ids, (el) => void ('style' in el && el.style && Object.assign(el.style, patch)), key);
  const editHtml = (fn: (html: string) => string) =>
    st().updateElements(ids, (el) => {
      if ((el.type === 'text' || el.type === 'shape') && el.html) el.html = fn(el.html);
    });

  const doCase = (mode: CaseMode) => {
    if (editor) changeCaseInEditor(editor, mode);
    else editHtml((h) => changeCaseInHtml(h, mode));
  };
  const clearFormatting = () => {
    if (editor) {
      editor.chain().focus().unsetAllMarks().run();
      return;
    }
    editHtml(clearFormattingInHtml);
    setStyle({ bold: false, italic: false, underline: false, strike: false, letterSpacing: 0, outline: undefined }, 'clear-format');
    st().updateElements(ids, (el: SlideElement) => void (el.effects = undefined));
  };
  const spacingEm = style.fontSize ? style.letterSpacing / style.fontSize : 0;
  const cols = style.columns ?? 1;

  return (
    <div className="menu-wrap" ref={pop.ref}>
      <TBtn title="More text options: change case, spacing, columns, clear formatting" active={pop.open} onClick={() => pop.setOpen((o) => !o)}>
        Aa ▾
      </TBtn>
      {pop.open && (
        <div className="tb-pop text-more">
          <div className="pop-title">Change case</div>
          <div className="case-grid">
            {(Object.keys(CASE_LABELS) as CaseMode[]).map((m) => (
              <button key={m} className="align-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => doCase(m)}>
                {CASE_LABELS[m]}
              </button>
            ))}
          </div>
          <label className="pop-row">
            <span>Line spacing</span>
            <select value={LINE_SPACING.reduce((a, b) => (Math.abs(b - style.lineHeight) < Math.abs(a - style.lineHeight) ? b : a))} onChange={(e) => setStyle({ lineHeight: Number(e.target.value) })}>
              {LINE_SPACING.map((v) => (
                <option key={v} value={v}>
                  {v.toFixed(v % 1 ? 2 : 1).replace(/0$/, '')}
                </option>
              ))}
            </select>
          </label>
          <label className="pop-row">
            <span>Character spacing</span>
            <select
              value={CHAR_SPACING.reduce((a, b) => (Math.abs(b.em - spacingEm) < Math.abs(a.em - spacingEm) ? b : a)).em}
              onChange={(e) => setStyle({ letterSpacing: Math.round(Number(e.target.value) * style.fontSize * 10) / 10 })}
            >
              {CHAR_SPACING.map((c) => (
                <option key={c.label} value={c.em}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <div className="pop-row">
            <span>Columns</span>
            <div className="seg">
              {[1, 2, 3].map((n) => (
                <button key={n} className={cols === n ? 'active' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => setStyle({ columns: n === 1 ? undefined : n })}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div className="pop-row">
            <span>Text outline</span>
            <div className="seg">
              <button className={!style.outline ? 'active' : ''} onClick={() => setStyle({ outline: undefined })}>
                None
              </button>
              <button className={style.outline ? 'active' : ''} onClick={() => setStyle({ outline: { color: style.outline?.color ?? '#111827', width: Math.max(1, Math.round(style.fontSize / 30)) } })}>
                On
              </button>
              {style.outline && (
                <label className="tb-color" title="Outline colour">
                  <span className="tb-color-chip" style={{ background: style.outline.color }} />
                  <input type="color" value={style.outline.color} onChange={(e) => setStyle({ outline: { ...style.outline!, color: e.target.value } }, 'outline-color')} />
                </label>
              )}
            </div>
          </div>
          <button className="btn small" onMouseDown={(e) => e.preventDefault()} onClick={clearFormatting}>
            ✕ Clear all formatting
          </button>
          {editor && <span className="muted small">Change case and Clear formatting act on the selected words.</span>}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Shape effects

const SHADOWS: { label: string; fx?: Effects['shadow'] }[] = [
  { label: 'None' },
  { label: 'Soft', fx: { x: 0, y: 8, blur: 24, color: 'rgba(0,0,0,0.25)' } },
  { label: 'Close', fx: { x: 4, y: 4, blur: 6, color: 'rgba(0,0,0,0.35)' } },
  { label: 'Hard', fx: { x: 10, y: 10, blur: 0, color: 'rgba(0,0,0,0.6)' } },
  { label: 'Lifted', fx: { x: 0, y: 24, blur: 40, color: 'rgba(0,0,0,0.3)' } },
];
const GLOWS = [0, 8, 16, 28];
const REFLECTIONS: { label: string; fx?: Effects['reflection'] }[] = [
  { label: 'None' },
  { label: 'Tight', fx: { distance: 2, opacity: 0.35 } },
  { label: 'Half', fx: { distance: 6, opacity: 0.5 } },
  { label: 'Full', fx: { distance: 10, opacity: 0.7 } },
];
const ROTATIONS: { label: string; fx?: Effects['rotate3d'] }[] = [
  { label: 'None' },
  { label: 'Left', fx: { x: 0, y: 25, perspective: 900 } },
  { label: 'Right', fx: { x: 0, y: -25, perspective: 900 } },
  { label: 'Tilt', fx: { x: 30, y: 0, perspective: 900 } },
];

/** PowerPoint's Shape Effects: shadow, glow, reflection and 3-D rotation for any object. */
export function EffectsPopover({ selected }: { selected: SlideElement[] }) {
  const pop = usePop();
  const ids = selected.map((e) => e.id);
  const fx = selected[0]?.effects ?? {};
  const set = (patch: Partial<Effects>, key?: string) =>
    useEditor.getState().updateElements(
      ids,
      (el) => {
        const next = { ...(el.effects ?? {}), ...patch } as Effects;
        (Object.keys(next) as (keyof Effects)[]).forEach((k) => next[k] === undefined && delete next[k]);
        el.effects = Object.keys(next).length ? next : undefined;
      },
      key,
    );
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const glowColor = fx.glow?.color ?? '#a78bfa';

  return (
    <div className="menu-wrap" ref={pop.ref}>
      <button className={`tb-text-btn ${pop.open ? 'active' : ''}`} title="Shape effects: shadow, glow, reflection, 3-D rotation" onClick={() => pop.setOpen((o) => !o)}>
        ✦ Effects
      </button>
      {pop.open && (
        <div className="tb-pop effects-pop">
          <div className="pop-title">Shadow</div>
          <div className="seg wrap">
            {SHADOWS.map((s) => (
              <button key={s.label} className={same(fx.shadow, s.fx) ? 'active' : ''} onClick={() => set({ shadow: s.fx })}>
                {s.label}
              </button>
            ))}
          </div>
          <div className="pop-title">Glow</div>
          <div className="seg wrap">
            {GLOWS.map((r) => (
              <button key={r} className={(fx.glow?.radius ?? 0) === r ? 'active' : ''} onClick={() => set({ glow: r ? { radius: r, color: glowColor } : undefined })}>
                {r ? `${r}px` : 'None'}
              </button>
            ))}
            <label className="tb-color" title="Glow colour">
              <span className="tb-color-chip" style={{ background: glowColor }} />
              <input type="color" value={/^#[0-9a-f]{6}$/i.test(glowColor) ? glowColor : '#a78bfa'} onChange={(e) => set({ glow: { radius: fx.glow?.radius || 16, color: e.target.value } }, 'glow-color')} />
            </label>
          </div>
          <div className="pop-title">Reflection</div>
          <div className="seg wrap">
            {REFLECTIONS.map((r) => (
              <button key={r.label} className={same(fx.reflection, r.fx) ? 'active' : ''} onClick={() => set({ reflection: r.fx })}>
                {r.label}
              </button>
            ))}
          </div>
          <div className="pop-title">3-D rotation</div>
          <div className="seg wrap">
            {ROTATIONS.map((r) => (
              <button key={r.label} className={same(fx.rotate3d, r.fx) ? 'active' : ''} onClick={() => set({ rotate3d: r.fx })}>
                {r.label}
              </button>
            ))}
          </div>
          <button className="btn small" onClick={() => set({ shadow: undefined, glow: undefined, reflection: undefined, rotate3d: undefined, bevel: undefined })}>
            Remove all effects
          </button>
        </div>
      )}
    </div>
  );
}
