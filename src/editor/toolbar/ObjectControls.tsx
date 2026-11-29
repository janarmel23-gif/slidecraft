import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useEditor } from '../../store/editorStore';
import type { ChartElement, DrawingElement, IconElement, ImageElement, MediaElement, SlideElement, TableElement, WidgetElement } from '../../model/types';
import { activeCell } from '../../render/objects';
import { openChartEditor } from '../objects/ChartEditor';
import { useDismiss } from '../../ui/ContextMenu';
import { Icon } from '../../ui/Icon';
import { db } from '../../storage/db';
import { ASSET_PREFIX, isAssetSrc, resolveAsset, saveImageAsset } from '../../storage/assets';
import { filterCss } from '../../render/styles';
import { removeSelectedBackgrounds, useBgRemoval } from '../../ai/bg/removeBackground';
import { removeFrame } from '../tools/frameActions';

const update = (ids: string[], fn: (el: SlideElement) => void, key?: string) => useEditor.getState().updateElements(ids, fn as never, key);
const Sep = () => <div className="tb-sep" />;

function TbButton({ children, title, active, onClick, disabled }: { children: ReactNode; title: string; active?: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button className={`tb-text-btn ${active ? 'active' : ''}`} title={title} aria-pressed={active} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {children}
    </button>
  );
}

/** A toolbar button that opens a small panel underneath it. */
function Popover({ label, title, children, wide }: { label: ReactNode; title: string; children: ReactNode; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, ref, () => setOpen(false));
  return (
    <div className="menu-wrap" ref={ref}>
      <button className={`tb-text-btn ${open ? 'active' : ''}`} title={title} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {label}
      </button>
      {open && <div className={`tb-pop ${wide ? 'wide' : ''}`}>{children}</div>}
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  return (
    <label className="pop-slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="tb-num">{format ? format(value) : value}</span>
    </label>
  );
}

function Swatch({ value, title, onChange }: { value: string; title: string; onChange: (v: string) => void }) {
  const safe = /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000';
  return (
    <label className="tb-color" title={title}>
      <span className="tb-color-chip" style={{ background: value || '#ffffff' }} />
      <input type="color" value={safe} aria-label={title} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function ObjectControls({ selected }: { selected: SlideElement[] }) {
  if (selected.length !== 1) return null;
  const el = selected[0];
  switch (el.type) {
    case 'table':
      return <TableControls el={el} />;
    case 'chart':
      return <ChartControls el={el} />;
    case 'icon':
      return <IconControls el={el} />;
    case 'drawing':
      return <DrawingControls el={el} />;
    case 'image':
      return <ImageControls el={el} />;
    case 'widget':
      return <WidgetControls el={el} />;
    case 'video':
    case 'audio':
      return <MediaControls el={el} />;
    default:
      return null;
  }
}

// ------------------------------------------------------------------ Video & audio
function MediaControls({ el }: { el: MediaElement }) {
  const set = (patch: Partial<MediaElement>) => update([el.id], (x) => void Object.assign(x, patch));
  return (
    <>
      <TbButton title="Start playing when the slide appears in the slide show" active={!!el.autoplay} onClick={() => set({ autoplay: !el.autoplay })}>
        ▶ Play automatically
      </TbButton>
      <TbButton title="Play again from the start when it ends" active={!!el.loop} onClick={() => set({ loop: !el.loop })}>
        🔁 Loop
      </TbButton>
    </>
  );
}

// ------------------------------------------------------------------ Table
function TableControls({ el }: { el: TableElement }) {
  const cell = activeCell.elementId === el.id ? activeCell : { r: el.rows.length - 1, c: el.rows[0].length - 1 };
  const rowH = el.h / el.rows.length;
  const edit = (fn: (t: TableElement) => void) => update([el.id], (x) => fn(x as TableElement));
  const addRow = () =>
    edit((t) => {
      t.rows.splice(cell.r + 1, 0, t.rows[0].map(() => ({ html: '<p></p>' })));
      t.h = Math.round(t.h + rowH);
    });
  const delRow = () =>
    edit((t) => {
      if (t.rows.length <= 1) return;
      t.rows.splice(Math.min(cell.r, t.rows.length - 1), 1);
      t.h = Math.round(t.h - rowH);
    });
  const addCol = () =>
    edit((t) => {
      const at = Math.min(cell.c + 1, t.colWidths.length);
      t.rows.forEach((row) => row.splice(at, 0, { html: '<p></p>' }));
      const n = t.colWidths.length + 1;
      t.colWidths = Array.from({ length: n }, () => 1 / n);
      t.w = Math.round(t.w * (n / (n - 1)));
    });
  const delCol = () =>
    edit((t) => {
      const n = t.colWidths.length;
      if (n <= 1) return;
      const at = Math.min(cell.c, n - 1);
      t.rows.forEach((row) => row.splice(at, 1));
      t.colWidths = Array.from({ length: n - 1 }, () => 1 / (n - 1));
      t.w = Math.round(t.w * ((n - 1) / n));
    });
  return (
    <>
      <TbButton title="Add a row below" onClick={addRow}>
        <Icon name="plus" size={14} /> Row
      </TbButton>
      <TbButton title="Add a column to the right" onClick={addCol}>
        <Icon name="plus" size={14} /> Column
      </TbButton>
      <TbButton title="Delete row" onClick={delRow} disabled={el.rows.length <= 1}>
        <Icon name="minus" size={14} /> Row
      </TbButton>
      <TbButton title="Delete column" onClick={delCol} disabled={el.colWidths.length <= 1}>
        <Icon name="minus" size={14} /> Col
      </TbButton>
      <Sep />
      <TbButton title="Header row" active={el.headerRow} onClick={() => edit((t) => void (t.headerRow = !t.headerRow))}>
        Header
      </TbButton>
      <TbButton title="Banded rows" active={el.banded} onClick={() => edit((t) => void (t.banded = !t.banded))}>
        Bands
      </TbButton>
      <Swatch value={el.headerFill ?? '#7c3aed'} title="Header colour" onChange={(v) => update([el.id], (x) => void ((x as TableElement).headerFill = v), 'table-header')} />
      <Swatch value={el.borderColor} title="Border colour" onChange={(v) => update([el.id], (x) => void ((x as TableElement).borderColor = v), 'table-border')} />
      <Sep />
      <span className="muted small">Double-click to type · Tab moves between cells</span>
      <Sep />
    </>
  );
}

// ------------------------------------------------------------------ Chart
function ChartControls({ el }: { el: ChartElement }) {
  const edit = (fn: (c: ChartElement) => void) => update([el.id], (x) => fn(x as ChartElement));
  return (
    <>
      <button className="btn small primary" onClick={() => openChartEditor(el.id)}>
        <Icon name="edit" size={14} /> Edit data
      </button>
      <select className="tb-select" value={el.chartType} title="Chart type" onChange={(e) => edit((c) => void (c.chartType = e.target.value as ChartElement['chartType']))}>
        {['column', 'bar', 'line', 'area', 'pie', 'doughnut'].map((t) => (
          <option key={t} value={t}>
            {t[0].toUpperCase() + t.slice(1)}
          </option>
        ))}
      </select>
      <TbButton title="Show legend" active={!!el.showLegend} onClick={() => edit((c) => void (c.showLegend = !c.showLegend))}>
        Legend
      </TbButton>
      <TbButton title="Show data labels" active={!!el.showValues} onClick={() => edit((c) => void (c.showValues = !c.showValues))}>
        Labels
      </TbButton>
      <Swatch value={el.textColor ?? '#374151'} title="Text colour" onChange={(v) => update([el.id], (x) => void ((x as ChartElement).textColor = v), 'chart-text')} />
      <Sep />
    </>
  );
}

// ------------------------------------------------------------------ Icon & drawing
function IconControls({ el }: { el: IconElement }) {
  if (!el.svg.includes('currentColor')) return null; // multicolour stickers keep their colours
  return (
    <>
      <Swatch value={el.color} title="Icon colour" onChange={(v) => update([el.id], (x) => void ((x as IconElement).color = v), 'icon-color')} />
      <Sep />
    </>
  );
}

// ------------------------------------------------------------------ Classroom widgets
function WidgetControls({ el }: { el: WidgetElement }) {
  const isMatch = el.widget === 'match';
  const toText = () => (isMatch ? (el.pairs ?? []).map((p) => `${p.left} = ${p.right}`).join('\n') : el.items.join('\n'));
  const [text, setText] = useState(toText);
  useEffect(() => setText(toText()), [el.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = (v: string) => {
    setText(v);
    const rows = v.split('\n').map((l) => l.trim()).filter(Boolean);
    update([el.id], (x) => {
      const w = x as WidgetElement;
      if (isMatch) w.pairs = rows.slice(0, 8).map((l) => { const m = l.match(/^(.+?)\s*[=:]\s*(.+)$/); return m ? { left: m[1], right: m[2] } : { left: l, right: '?' }; });
      else w.items = rows.slice(0, w.widget === 'scoreboard' ? 6 : 40);
    }, `widget-${el.id}`);
  };
  const label = { spinner: 'Edit names', scoreboard: 'Edit teams', match: 'Edit pairs', timer: '' }[el.widget];
  return (
    <>
      {el.widget === 'timer' ? (
        <label className="tb-inline">
          Minutes
          <input type="number" min={0.5} max={60} step={0.5} value={(el.seconds ?? 60) / 60} onChange={(e) => update([el.id], (x) => void ((x as WidgetElement).seconds = Math.round(Math.max(0.5, Number(e.target.value) || 1) * 60)), `widget-${el.id}`)} />
        </label>
      ) : (
        <Popover label={label} title={label}>
          <textarea className="widget-edit" rows={8} value={text} onChange={(e) => save(e.target.value)} aria-label={label} />
          <p className="muted small">{isMatch ? 'One pair per line: term = meaning' : 'One per line'}</p>
        </Popover>
      )}
      <Swatch value={el.colors[0]} title="Main colour" onChange={(v) => update([el.id], (x) => void ((x as WidgetElement).colors = [v, ...(x as WidgetElement).colors.slice(1)]), 'widget-color')} />
      <span className="muted small tb-hint">Interactive in the slide show</span>
      <Sep />
    </>
  );
}

function DrawingControls({ el }: { el: DrawingElement }) {
  return (
    <>
      <Swatch value={el.strokes[0]?.color ?? '#111827'} title="Ink colour" onChange={(v) => update([el.id], (x) => (x as DrawingElement).strokes.forEach((s) => (s.color = v)), 'ink')} />
      <Sep />
    </>
  );
}

// ------------------------------------------------------------------ Image
type Filters = NonNullable<ImageElement['filters']>;
const PRESETS: { name: string; f: Filters }[] = [
  { name: 'Original', f: {} },
  { name: 'Vivid', f: { saturation: 1.45, contrast: 1.1 } },
  { name: 'B&W', f: { grayscale: 1, contrast: 1.15 } },
  { name: 'Sepia', f: { sepia: 0.8, contrast: 1.05 } },
  { name: 'Warm', f: { temperature: 0.5, saturation: 1.1 } },
  { name: 'Cool', f: { temperature: -0.5 } },
  { name: 'Fade', f: { contrast: 0.8, brightness: 1.1, saturation: 0.75 } },
  { name: 'Drama', f: { contrast: 1.4, saturation: 1.2, brightness: 0.9 } },
];

function FilterThumb({ src, f }: { src?: string; f: Filters }) {
  return <span className="filter-thumb" style={{ backgroundImage: src ? `url("${src}")` : undefined, filter: filterCss(f) || undefined }} />;
}

function useNaturalSize(src: string): { w: number; h: number } | null {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      if (isAssetSrc(src)) {
        const rec = await db.assets.get(src.slice(ASSET_PREFIX.length));
        if (rec?.width && rec.height) return alive && setSize({ w: rec.width, h: rec.height });
      }
      const url = await resolveAsset(src).catch(() => src);
      const img = new Image();
      img.onload = () => alive && setSize({ w: img.naturalWidth, h: img.naturalHeight });
      img.src = url;
    })();
    return () => {
      alive = false;
    };
  }, [src]);
  return size;
}

function ImageControls({ el }: { el: ImageElement }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const bgBusy = useBgRemoval((s) => s.status !== null);
  const [thumb, setThumb] = useState<string>();
  useEffect(() => {
    void resolveAsset(el.src).then(setThumb).catch(() => undefined);
  }, [el.src]);
  const natural = useNaturalSize(el.src);
  const f = el.filters ?? {};
  const setF = (patch: Partial<Filters>, key = 'img-filter') => update([el.id], (x) => void ((x as ImageElement).filters = { ...((x as ImageElement).filters ?? {}), ...patch }), key);

  // Crop as zoom + focus point; stored as a crop rectangle in image fractions.
  const crop = (() => {
    if (!natural) return { zoom: 1, px: 0.5, py: 0.5 };
    const c = el.crop;
    if (!c) return { zoom: 1, px: 0.5, py: 0.5 };
    const ea = el.w / el.h;
    const ia = natural.w / natural.h;
    const baseW = ia > ea ? ea / ia : 1;
    const zoom = Math.max(1, baseW / c.w);
    return { zoom, px: c.w < 1 ? c.x / (1 - c.w) : 0.5, py: c.h < 1 ? c.y / (1 - c.h) : 0.5 };
  })();
  const setCrop = (zoom: number, px: number, py: number) => {
    if (!natural) return;
    const ea = el.w / el.h;
    const ia = natural.w / natural.h;
    let w = ia > ea ? ea / ia : 1;
    let h = ia > ea ? 1 : ia / ea;
    w /= zoom;
    h /= zoom;
    update([el.id], (x) => void ((x as ImageElement).crop = { x: (1 - w) * px, y: (1 - h) * py, w, h }), 'img-crop');
  };

  return (
    <>
      <TbButton title={el.src ? 'Replace image' : 'Add a photo to this frame'} onClick={() => fileRef.current?.click()}>
        <Icon name="upload" size={14} /> {el.src ? 'Replace' : 'Add photo'}
      </TbButton>
      {el.src && (
        <TbButton title="Remove the background (runs on this device, free)" disabled={bgBusy} onClick={() => void removeSelectedBackgrounds()}>
          ✂️ {bgBusy ? 'Removing…' : 'BG Remover'}
        </TbButton>
      )}
      {el.frame && (
        <TbButton title="Turn the frame back into a rectangular picture" onClick={() => removeFrame(el.id)}>
          Remove frame
        </TbButton>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const rec = await saveImageAsset(file, file.name);
          update([el.id], (x) => {
            (x as ImageElement).src = `${ASSET_PREFIX}${rec.id}`;
            delete (x as ImageElement).crop;
          });
        }}
      />
      <Popover title="Crop" label={<>✂ Crop</>}>
        <Slider label="Zoom" value={Number(crop.zoom.toFixed(2))} min={1} max={4} step={0.05} onChange={(z) => setCrop(z, crop.px, crop.py)} format={(v) => `${v.toFixed(1)}×`} />
        <Slider label="Left ↔ right" value={Number(crop.px.toFixed(2))} min={0} max={1} step={0.01} onChange={(p) => setCrop(crop.zoom, p, crop.py)} format={(v) => `${Math.round(v * 100)}%`} />
        <Slider label="Top ↕ bottom" value={Number(crop.py.toFixed(2))} min={0} max={1} step={0.01} onChange={(p) => setCrop(crop.zoom, crop.px, p)} format={(v) => `${Math.round(v * 100)}%`} />
        <button className="btn small block" onClick={() => update([el.id], (x) => void delete (x as ImageElement).crop)}>
          Reset crop
        </button>
      </Popover>
      <TbButton title="Flip horizontally" active={!!el.flipX} onClick={() => update([el.id], (x) => void ((x as ImageElement).flipX = !(x as ImageElement).flipX))}>
        ⇋
      </TbButton>
      <TbButton title="Flip vertically" active={!!el.flipY} onClick={() => update([el.id], (x) => void ((x as ImageElement).flipY = !(x as ImageElement).flipY))}>
        ⇵
      </TbButton>
      <Popover title="Filters and adjustments" label={<>🎨 Edit</>} wide>
        <div className="filter-grid">
          {PRESETS.map((p) => (
            <button key={p.name} className="filter-pick" onClick={() => update([el.id], (x) => void ((x as ImageElement).filters = { ...p.f }))}>
              <FilterThumb src={thumb} f={p.f} />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
        <Slider label="Brightness" value={f.brightness ?? 1} min={0.3} max={1.8} step={0.02} onChange={(v) => setF({ brightness: v })} format={(v) => `${Math.round((v - 1) * 100)}`} />
        <Slider label="Contrast" value={f.contrast ?? 1} min={0.3} max={1.8} step={0.02} onChange={(v) => setF({ contrast: v })} format={(v) => `${Math.round((v - 1) * 100)}`} />
        <Slider label="Saturation" value={f.saturation ?? 1} min={0} max={2.5} step={0.02} onChange={(v) => setF({ saturation: v })} format={(v) => `${Math.round((v - 1) * 100)}`} />
        <Slider label="Warmth" value={f.temperature ?? 0} min={-1} max={1} step={0.02} onChange={(v) => setF({ temperature: v })} format={(v) => `${Math.round(v * 100)}`} />
        <Slider label="Blur" value={f.blur ?? 0} min={0} max={20} step={0.5} onChange={(v) => setF({ blur: v })} />
        <Slider label="Corners" value={el.radius ?? 0} min={0} max={Math.round(Math.min(el.w, el.h) / 2)} step={1} onChange={(v) => update([el.id], (x) => void ((x as ImageElement).radius = v), 'img-radius')} />
        <button className="btn small block" onClick={() => update([el.id], (x) => void delete (x as ImageElement).filters)}>
          Reset adjustments
        </button>
      </Popover>
      <Sep />
    </>
  );
}
