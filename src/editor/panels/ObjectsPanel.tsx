import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { useEditor } from '../../store/editorStore';
import { createChart, createIcon, createStickyNote, createTable, STICKY_COLORS } from '../../model/objectFactories';
import { createImage } from '../../model/factories';
import type { ChartElement } from '../../model/types';
import { saveImageAsset, ASSET_PREFIX } from '../../storage/assets';
import { Modal } from '../../ui/Modal';
import { Icon } from '../../ui/Icon';

const deck = () => useEditor.getState().deck!;

// ------------------------------------------------------------------ Tables
const TABLE_SIZES: [number, number][] = [[2, 2], [3, 3], [4, 3], [5, 4], [3, 5], [6, 2]];

export function TablesSection() {
  const add = useEditor((s) => s.addElement);
  return (
    <>
      <h3>Tables</h3>
      <div className="table-picks">
        {TABLE_SIZES.map(([r, c]) => (
          <button key={`${r}x${c}`} className="table-pick" title={`${r} rows × ${c} columns`} onClick={() => add(createTable(deck().theme, deck().size, r, c))}>
            <span className="table-mini" style={{ gridTemplateColumns: `repeat(${c}, 1fr)` }}>
              {Array.from({ length: r * c }, (_, i) => (
                <i key={i} className={i < c ? 'h' : ''} />
              ))}
            </span>
            <span>
              {r}×{c}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Charts
const CHARTS: { id: ChartElement['chartType']; label: string; icon: string }[] = [
  { id: 'column', label: 'Column', icon: 'M4 20V10h3v10zM10.5 20V4h3v16zM17 20v-7h3v7z' },
  { id: 'bar', label: 'Bar', icon: 'M4 4h10v3H4zM4 10.5h16v3H4zM4 17h7v3H4z' },
  { id: 'line', label: 'Line', icon: 'M3 17l5-6 4 4 8-9' },
  { id: 'area', label: 'Area', icon: 'M3 20v-4l5-6 4 4 8-8v14z' },
  { id: 'pie', label: 'Pie', icon: 'M12 3v9h9a9 9 0 1 1-9-9zM14 2a8 8 0 0 1 8 8h-8z' },
  { id: 'doughnut', label: 'Doughnut', icon: 'M12 3a9 9 0 1 0 9 9h-4a5 5 0 1 1-5-5z' },
];

export function ChartsSection() {
  const add = useEditor((s) => s.addElement);
  return (
    <>
      <h3>Charts</h3>
      <div className="shape-grid">
        {CHARTS.map((c) => (
          <button key={c.id} className="shape-btn chart-btn" title={`${c.label} chart`} onClick={() => add(createChart(deck().theme, deck().size, c.id))}>
            <svg viewBox="0 0 24 24" width="30" height="30">
              <path d={c.icon} fill={c.id === 'line' ? 'none' : 'currentColor'} stroke={c.id === 'line' ? 'currentColor' : 'none'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{c.label}</span>
          </button>
        ))}
      </div>
      <p className="muted small">Double-click a chart to edit its data.</p>
    </>
  );
}

// ------------------------------------------------------------------ Sticky notes & QR
export function StickyAndQrSection() {
  const add = useEditor((s) => s.addElement);
  const [qr, setQr] = useState(false);
  return (
    <>
      <h3>Sticky notes</h3>
      <div className="sticky-row">
        {STICKY_COLORS.map((c) => (
          <button key={c} className="sticky-pick" style={{ background: c }} title="Add sticky note" onClick={() => add(createStickyNote(deck().theme, deck().size, c))} />
        ))}
      </div>
      <h3>QR code</h3>
      <button className="btn block" onClick={() => setQr(true)}>
        <QrGlyph /> Create a QR code
      </button>
      {qr && <QrDialog onClose={() => setQr(false)} />}
    </>
  );
}

function QrGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm8-2h3v3h-3zm3 3h3v3h-3zm-3 3h3v2h-3zm5-6h3v3h-3zm0 6h3v2h-3z" />
    </svg>
  );
}

function QrDialog({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('https://');
  const [dark, setDark] = useState('#111827');
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      if (!text.trim()) return setPreview(null);
      QRCode.toDataURL(text, { width: 600, margin: 2, color: { dark, light: '#ffffff' }, errorCorrectionLevel: 'M' })
        .then(setPreview)
        .catch(() => setPreview(null));
    }, 200);
    return () => clearTimeout(t);
  }, [text, dark]);

  const insert = async () => {
    if (!preview) return;
    setBusy(true);
    const blob = await (await fetch(preview)).blob();
    const rec = await saveImageAsset(blob, 'QR code.png');
    const d = deck();
    const s = Math.round(d.size.h * 0.35);
    const el = createImage(`${ASSET_PREFIX}${rec.id}`, { w: s, h: s }, d.size);
    el.name = 'QR code';
    useEditor.getState().addElement(el);
    onClose();
  };

  return (
    <Modal title="Create a QR code" onClose={onClose}>
      <div className="qr-dialog">
        <label className="field">
          <span>Link or text</span>
          <input value={text} autoFocus onChange={(e) => setText(e.target.value)} placeholder="https://example.com" />
        </label>
        <label className="field">
          <span>Colour</span>
          <input type="color" value={dark} onChange={(e) => setDark(e.target.value)} />
        </label>
        <div className="qr-preview">{preview ? <img src={preview} alt="QR code preview" /> : <span className="muted">Type a link to see the code</span>}</div>
        <button className="btn primary block" disabled={!preview || busy} onClick={() => void insert()}>
          Add to slide
        </button>
        <p className="muted small">The code is generated on your device; nothing is sent anywhere.</p>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Icons & stickers (Iconify)
/** Iconify serves 200,000+ open-source icons; colourful sets work as stickers. */
const ICON_SETS = 'mdi,ph,tabler,lucide,material-symbols,carbon';
const STICKER_SETS = 'fluent-emoji-flat,noto,twemoji,openmoji,streamline-emojis';
const QUICK = ['star', 'heart', 'check', 'arrow', 'book', 'school', 'idea', 'chart', 'rocket', 'globe', 'music', 'leaf'];

export function GraphicsSection() {
  const [mode, setMode] = useState<'icons' | 'stickers'>('icons');
  const [query, setQuery] = useState('star');
  const [results, setResults] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const req = useRef(0);

  useEffect(() => {
    const id = ++req.current;
    const q = query.trim();
    if (!q) return setResults([]);
    const t = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(q)}&limit=48&prefixes=${mode === 'icons' ? ICON_SETS : STICKER_SETS}`);
        const data = (await res.json()) as { icons?: string[] };
        if (id === req.current) setResults(data.icons ?? []);
      } catch {
        if (id === req.current) setError('Could not reach the icon library. Check your internet connection.');
      } finally {
        if (id === req.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query, mode]);

  const add = async (name: string) => {
    const [prefix, icon] = name.split(':');
    const res = await fetch(`https://api.iconify.design/${prefix}/${icon}.svg`);
    if (!res.ok) return;
    const svg = await res.text();
    if (!svg.trim().startsWith('<svg')) return;
    const d = deck();
    useEditor.getState().addElement(createIcon(svg, icon.replace(/-/g, ' '), d.size, mode === 'icons' ? d.theme.colors.accent1 : ''));
  };

  return (
    <>
      <h3>Graphics</h3>
      <div className="seg two">
        <button className={mode === 'icons' ? 'active' : ''} onClick={() => setMode('icons')}>
          Icons
        </button>
        <button className={mode === 'stickers' ? 'active' : ''} onClick={() => setMode('stickers')}>
          Stickers
        </button>
      </div>
      <label className="gallery-search compact-search">
        <Icon name="search" size={16} />
        <input type="search" value={query} placeholder="Search icons and stickers" onChange={(e) => setQuery(e.target.value)} aria-label="Search graphics" />
      </label>
      <div className="quick-tags">
        {QUICK.map((q) => (
          <button key={q} className="chip small" onClick={() => setQuery(q)}>
            {q}
          </button>
        ))}
      </div>
      {error && <p className="error small">{error}</p>}
      {loading && results.length === 0 && <p className="muted small">Searching…</p>}
      <div className="icon-grid">
        {results.map((name) => (
          <button key={name} className="icon-pick" title={name} onClick={() => void add(name)}>
            <img src={`https://api.iconify.design/${name.replace(':', '/')}.svg${mode === 'icons' ? '?color=%23374151' : ''}`} alt={name} loading="lazy" draggable={false} />
          </button>
        ))}
      </div>
      <p className="muted small">Open-source icons from Iconify (your search words are sent to api.iconify.design).</p>
    </>
  );
}
