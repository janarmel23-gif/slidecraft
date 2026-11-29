import { useEffect, useMemo, useRef, useState } from 'react';
import { useDismiss } from '../ui/ContextMenu';
import { useEditor } from '../store/editorStore';
import { BASE_FONTS, deckFonts, GOOGLE_FONTS, loadFont, loadPreview, SYSTEM_FONTS, type FontCategory } from './googleFonts';

const CATS: (FontCategory | 'All')[] = ['All', 'Sans', 'Serif', 'Display', 'Handwriting', 'Kids', 'Mono'];

/** Searchable font menu: document fonts first, then popular Google Fonts by category. */
export function FontPicker({ value, onChange }: { value: string; onChange: (family: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<FontCategory | 'All'>('All');
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useDismiss(open, ref, () => setOpen(false));
  const deck = useEditor((s) => s.deck);
  const used = useMemo(() => (deck && open ? deckFonts(deck) : []), [deck, open]);

  const all = useMemo(() => {
    const seen = new Set<string>();
    const out: { family: string; cat: FontCategory | 'System' }[] = [];
    for (const f of [...GOOGLE_FONTS, ...BASE_FONTS.map((family) => ({ family, cat: 'Sans' as const })), ...SYSTEM_FONTS.map((family) => ({ family, cat: 'System' as const }))]) {
      if (!seen.has(f.family)) {
        seen.add(f.family);
        out.push(f);
      }
    }
    return out;
  }, []);
  const shown = all.filter((f) => (cat === 'All' || f.cat === cat) && f.family.toLowerCase().includes(q.trim().toLowerCase()));

  // Load previews only for fonts scrolled into view.
  useEffect(() => {
    if (!open || !listRef.current) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && loadPreview((e.target as HTMLElement).dataset.family!)),
      { root: listRef.current, rootMargin: '120px' },
    );
    listRef.current.querySelectorAll<HTMLElement>('[data-family]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [open, shown.length, cat, q]);

  const pick = (family: string) => {
    loadFont(family);
    onChange(family);
    setOpen(false);
  };

  return (
    <div className="font-picker" ref={ref}>
      <button
        className="tb-select font font-btn"
        style={{ fontFamily: value }}
        title="Font"
        aria-haspopup="listbox"
        aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()} // keep the text selection while choosing
        onClick={() => setOpen((o) => !o)}
      >
        {value}
      </button>
      {open && (
        <div className="popover font-pop" onMouseDown={(e) => e.target instanceof HTMLInputElement || e.preventDefault()}>
          <input className="font-search" autoFocus placeholder="Search fonts" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search fonts" />
          <div className="chips font-cats">
            {CATS.map((c) => (
              <button key={c} className={`chip small ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>{c}</button>
            ))}
          </div>
          <div className="font-list" ref={listRef} role="listbox" aria-label="Fonts">
            {!q && cat === 'All' && used.length > 0 && (
              <>
                <div className="font-group">In this presentation</div>
                {used.map((f) => (
                  <button key={`u-${f}`} role="option" aria-selected={f === value} data-family={f} className={f === value ? 'active' : ''} style={{ fontFamily: f }} onClick={() => pick(f)}>{f}</button>
                ))}
                <div className="font-group">All fonts</div>
              </>
            )}
            {shown.map((f) => (
              <button key={f.family} role="option" aria-selected={f.family === value} data-family={f.family} className={f.family === value ? 'active' : ''} style={{ fontFamily: `'${f.family}', ${f.cat === 'Serif' ? 'serif' : f.cat === 'Mono' ? 'monospace' : 'sans-serif'}` }} onClick={() => pick(f.family)}>
                {f.family}
                <span className="muted small">{f.cat}</span>
              </button>
            ))}
            {!shown.length && <p className="muted small">No fonts match “{q}”.</p>}
          </div>
          <p className="muted small">Free Google Fonts. They load from fonts.googleapis.com when used.</p>
        </div>
      )}
    </div>
  );
}
