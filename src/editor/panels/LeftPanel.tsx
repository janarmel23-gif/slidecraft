import { useCallback, useEffect, useRef, useState } from 'react';
import { getCurrentSlide, useEditor, type PanelTab } from '../../store/editorStore';
import { AnimatePanel } from './AnimatePanel';
import { DrawPanel } from '../draw/DrawTool';
import { ChartsSection, GraphicsSection, StickyAndQrSection, TablesSection } from './ObjectsPanel';
import { createPageNumber } from '../../model/objectFactories';
import { TemplateSlides } from './TemplateSlides';
import { BrandKitSection } from '../tools/ResizeBrand';
import { createLine, createShape, createText, shapeLabel } from '../../model/factories';
import { SHAPE_KINDS, SHAPE_PATHS } from '../../model/shapes';
import type { Background, ShapeKind } from '../../model/types';
import { db, type AssetRecord } from '../../storage/db';
import { useAssetUrl, ASSET_PREFIX } from '../../storage/assets';
import { addImageFiles, addImageFromAsset } from '../imageImport';
import { Icon, type IconName } from '../../ui/Icon';
import { LayoutThumb } from './LayoutThumb';
import { PhotosPanel } from '../../stock/PhotosPanel';
import { AiPanel } from '../../ai/AiPanel';
import { ClassroomPanel } from '../classroom/ClassroomPanel';
import { removeBackgrounds, useBgRemoval, BG_MODEL_SIZE } from '../../ai/bg/removeBackground';
import { fillFrame, selectedFrame } from '../tools/frameActions';
import { showNotice } from '../../io/pptx/browser';

const TABS: { id: PanelTab; label: string; icon: IconName }[] = [
  { id: 'design', label: 'Design', icon: 'layout' },
  { id: 'elements', label: 'Elements', icon: 'shapes' },
  { id: 'text', label: 'Text', icon: 'text' },
  { id: 'photos', label: 'Photos', icon: 'image' },
  { id: 'uploads', label: 'Uploads', icon: 'upload' },
  { id: 'draw', label: 'Draw', icon: 'edit' },
  { id: 'classroom', label: 'Class', icon: 'grid' },
  { id: 'ai', label: 'AI', icon: 'wand' },
  { id: 'animate', label: 'Animate', icon: 'sparkle' },
];

export function LeftPanel() {
  const tab = useEditor((s) => s.panel);
  const setTab = useEditor((s) => s.setPanel);
  return (
    <div className="left">
      <nav className="rail" aria-label="Editor panels">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`rail-btn ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(tab === t.id ? null : t.id)}
            aria-pressed={tab === t.id}
            aria-label={t.label}
            title={t.label}
          >
            <Icon name={t.icon} size={22} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      {tab && (
        <aside className="panel">
          <div className="panel-head">
            <h2>{TABS.find((t) => t.id === tab)?.label}</h2>
            <button className="icon-btn" title="Close panel" onClick={() => setTab(null)}>
              <Icon name="x" />
            </button>
          </div>
          <div className="panel-body">
            {tab === 'design' && <DesignTab />}
            {tab === 'elements' && <ElementsTab />}
            {tab === 'text' && <TextTab />}
            {tab === 'photos' && <PhotosPanel />}
            {tab === 'uploads' && <UploadsTab />}
            {tab === 'ai' && <AiPanel />}
            {tab === 'classroom' && <ClassroomPanel />}
            {tab === 'animate' && <AnimatePanel />}
            {tab === 'draw' && <DrawPanel />}
          </div>
        </aside>
      )}
    </div>
  );
}

// ---------------- Design ----------------
const BG_SWATCHES = ['#ffffff', '#f8fafc', '#fef3c7', '#ede9fe', '#e0f2fe', '#dcfce7', '#fee2e2', '#111827', '#1e1b4b', '#0f172a'];
const BG_GRADIENTS: Background[] = [
  { kind: 'gradient', angle: 135, stops: [{ offset: 0, color: '#7c3aed' }, { offset: 1, color: '#06b6d4' }] },
  { kind: 'gradient', angle: 135, stops: [{ offset: 0, color: '#f97316' }, { offset: 1, color: '#ec4899' }] },
  { kind: 'gradient', angle: 160, stops: [{ offset: 0, color: '#0f172a' }, { offset: 1, color: '#334155' }] },
  { kind: 'gradient', angle: 120, stops: [{ offset: 0, color: '#fdf4ff' }, { offset: 1, color: '#e0e7ff' }] },
];

function DesignTab() {
  const deck = useEditor((s) => s.deck)!;
  const slide = useEditor(getCurrentSlide)!;
  const { setSlideLayout, update } = useEditor.getState();

  const setBg = (bg: Background | undefined, all = false) =>
    update((d) => {
      for (const s of d.slides) if (all || s.id === slide.id) s.background = bg;
    });

  return (
    <>
      <TemplateSlides />
      <BrandKitSection />
      <h3>Layouts</h3>
      <div className="layout-grid">
        {deck.layouts.map((l) => (
          <button
            key={l.id}
            className={`layout-btn ${slide.layoutId === l.id ? 'active' : ''}`}
            onClick={() => setSlideLayout(slide.id, l.id)}
            title={l.name}
          >
            <LayoutThumb deck={deck} layout={l} width={118} />
            <span>{l.name}</span>
          </button>
        ))}
      </div>
      <h3>Background</h3>
      <div className="swatches">
        {BG_SWATCHES.map((c) => (
          <button key={c} className="swatch" style={{ background: c }} title={c} onClick={() => setBg({ kind: 'solid', color: c })} />
        ))}
        {BG_GRADIENTS.map((g, i) => (
          <button
            key={i}
            className="swatch"
            title="Gradient"
            style={{ background: g.kind === 'gradient' ? `linear-gradient(${g.angle}deg, ${g.stops.map((s) => s.color).join(',')})` : undefined }}
            onClick={() => setBg(g)}
          />
        ))}
        <label className="swatch custom" title="Custom color">
          <Icon name="palette" size={16} />
          <input
            type="color"
            onChange={(e) =>
              update(
                (d) => {
                  const s = d.slides.find((x) => x.id === slide.id);
                  if (s) s.background = { kind: 'solid', color: e.target.value };
                },
                { key: 'bg-color' },
              )
            }
          />
        </label>
      </div>
      <div className="row gap">
        <button className="btn small" onClick={() => setBg(slide.background, true)}>Apply to all slides</button>
        <button className="btn small ghost" onClick={() => setBg(undefined)}>Reset</button>
      </div>
      <p className="muted small">Themes, brand kits and the slide master are coming in phase 3.</p>
    </>
  );
}

// ---------------- Elements ----------------
function ElementsTab() {
  const theme = useEditor((s) => s.deck!.theme);
  const add = useEditor((s) => s.addElement);
  return (
    <>
      <h3>Shapes</h3>
      <div className="shape-grid">
        {SHAPE_KINDS.map((k: ShapeKind) => (
          <button key={k} className="shape-btn" title={shapeLabel(k)} onClick={() => add(createShape(theme, k))}>
            <svg viewBox="-4 -4 108 108" preserveAspectRatio="none">
              <path d={SHAPE_PATHS[k]} fill={theme.colors.accent1} />
            </svg>
          </button>
        ))}
      </div>
      <h3>Lines</h3>
      <div className="shape-grid">
        <button className="shape-btn" title="Line" onClick={() => add(createLine(theme))}>
          <Icon name="line" size={28} />
        </button>
        <button className="shape-btn" title="Arrow" onClick={() => add(createLine(theme, { name: 'Arrow', endArrow: true }))}>
          <Icon name="arrow" size={28} />
        </button>
        <button className="shape-btn" title="Dashed line" onClick={() => add(createLine(theme, { name: 'Dashed line', dash: 'dash' }))}>
          <svg viewBox="0 0 24 24" width="28" height="28"><path d="M3 12h18" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /></svg>
        </button>
        <button className="shape-btn" title="Double arrow" onClick={() => add(createLine(theme, { name: 'Double arrow', startArrow: true, endArrow: true }))}>
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4" /></svg>
        </button>
      </div>
      <TablesSection />
      <ChartsSection />
      <StickyAndQrSection />
      <GraphicsSection />
    </>
  );
}

// ---------------- Text ----------------
function TextTab() {
  const deck = useEditor((s) => s.deck)!;
  const add = useEditor((s) => s.addElement);
  const { theme, size } = deck;
  const k = size.h / 1080;
  const center = (w: number, h: number) => ({ x: Math.round((size.w - w) / 2), y: Math.round((size.h - h) / 2), w, h });
  const presets = [
    { label: 'Add a heading', cls: 'preset-h1', make: () => createText(theme, { name: 'Heading', html: '<p>Add a heading</p>', ...center(1100 * k, 140 * k), style: { fontFamily: theme.fonts.heading, fontSize: Math.round(96 * k), bold: true, color: theme.colors.heading, align: 'center' } }) },
    { label: 'Add a subheading', cls: 'preset-h2', make: () => createText(theme, { name: 'Subheading', html: '<p>Add a subheading</p>', ...center(900 * k, 90 * k), style: { fontFamily: theme.fonts.heading, fontSize: Math.round(56 * k), bold: true, color: theme.colors.heading, align: 'center' } }) },
    { label: 'Add a little bit of body text', cls: 'preset-body', make: () => createText(theme, { name: 'Body text', html: '<p>Add a little bit of body text</p>', ...center(900 * k, 70 * k), style: { fontSize: Math.round(36 * k), align: 'center' } }) },
    { label: 'Add a bulleted list', cls: 'preset-body', make: () => createText(theme, { name: 'List', html: '<ul><li><p>First point</p></li><li><p>Second point</p></li><li><p>Third point</p></li></ul>', ...center(900 * k, 200 * k), style: { fontSize: Math.round(36 * k) } }) },
  ];
  return (
    <>
      <button className="btn primary block" onClick={() => add(createText(theme, { ...center(800 * k, 80 * k), style: { fontSize: Math.round(40 * k) } }))}>
        <Icon name="text" /> Add a text box
      </button>
      <h3>Default text styles</h3>
      <div className="text-presets">
        {presets.map((p) => (
          <button key={p.label} className={`text-preset ${p.cls}`} onClick={() => add(p.make())}>
            {p.label}
          </button>
        ))}
      </div>
      <h3>Dynamic text</h3>
      <div className="row gap wrap">
        <button className="btn small" onClick={() => add(createPageNumber(theme, size))}>Page number</button>
        <button className="btn small" onClick={() => add(createPageNumber(theme, size, true))}>Page “3 / 12”</button>
        <button
          className="btn small"
          title="Add a page number to every slide"
          onClick={() =>
            useEditor.getState().update((d) => {
              for (const sl of d.slides) {
                if (sl.elements.some((e) => e.name === 'Page number')) continue;
                sl.elements.push(createPageNumber(theme, size));
              }
            })
          }
        >
          Number all slides
        </button>
      </div>
      <p className="muted small">Tip: double-click any text or shape to type in it. Type {'{{page}}'} in any text box for the slide number.</p>
    </>
  );
}

// ---------------- Uploads ----------------
function UploadsTab() {
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const bgBusy = useBgRemoval((s) => s.status !== null);
  const inputRef = useRef<HTMLInputElement>(null);
  const refresh = useCallback(async () => setAssets((await db.assets.orderBy('createdAt').reverse().toArray()).filter((a) => !/^(video|audio)\//.test(a.type))), []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  /** Bulk background remover: each picture gets a new copy without its background. */
  const removeBg = async () => {
    const items = assets.filter((a) => picked.includes(a.id)).map((a) => ({ src: `${ASSET_PREFIX}${a.id}`, name: a.name }));
    if (!items.length) return;
    const { results, failed } = await removeBackgrounds(items);
    await refresh();
    const made = results.filter(Boolean) as AssetRecord[];
    setPicked(made.map((r) => r.id));
    if (made.length)
      showNotice(
        `Removed ${made.length} background${made.length === 1 ? '' : 's'}`,
        [`The new pictures are at the top of your uploads; the originals are kept.${failed ? ` ${failed} could not be processed.` : ''}`],
        failed ? 'info' : 'success',
      );
  };

  return (
    <>
      <button className="btn primary block" disabled={busy} onClick={() => inputRef.current?.click()}>
        <Icon name="upload" /> {busy ? 'Uploading…' : 'Upload images'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          setBusy(true);
          try {
            await addImageFiles(files);
          } finally {
            setBusy(false);
            void refresh();
          }
        }}
      />
      <p className="muted small">You can also drag images onto the slide or paste them with Ctrl+V. Uploads stay in this browser.</p>
      {assets.length > 0 && (
        <div className="row gap upload-tools">
          <span className="muted small grow">{selecting ? `${picked.length} selected` : `${assets.length} upload${assets.length === 1 ? '' : 's'}`}</span>
          {selecting && (
            <button className="btn small ghost" onClick={() => setPicked(picked.length === assets.length ? [] : assets.map((a) => a.id))}>
              {picked.length === assets.length ? 'Clear' : 'Select all'}
            </button>
          )}
          <button
            className={`btn small ${selecting ? '' : 'ghost'}`}
            onClick={() => {
              setSelecting((v) => !v);
              setPicked([]);
            }}
          >
            {selecting ? 'Done' : 'Select'}
          </button>
        </div>
      )}
      {selecting && (
        <div className="upload-bulk">
          <button className="btn small primary block" disabled={!picked.length || bgBusy} onClick={() => void removeBg()}>
            ✂️ {bgBusy ? 'Removing backgrounds…' : picked.length > 1 ? `Remove ${picked.length} backgrounds` : 'Remove background'}
          </button>
          <span className="muted small">Free and private: runs on this device. The first time downloads the remover ({BG_MODEL_SIZE}).</span>
        </div>
      )}
      <div className={`upload-grid ${selecting ? 'is-selecting' : ''}`}>
        {assets.map((a) => (
          <UploadThumb key={a.id} asset={a} selecting={selecting} picked={picked.includes(a.id)} onPick={() => toggle(a.id)} />
        ))}
      </div>
    </>
  );
}

function UploadThumb({ asset, selecting, picked, onPick }: { asset: AssetRecord; selecting?: boolean; picked?: boolean; onPick?: () => void }) {
  const url = useAssetUrl(`${ASSET_PREFIX}${asset.id}`);
  const natural = { w: asset.width ?? 800, h: asset.height ?? 600 };
  return (
    <button
      className={`upload-thumb ${picked ? 'is-picked' : ''} ${asset.type === 'image/png' ? 'is-png' : ''}`}
      title={selecting ? `${picked ? 'Unselect' : 'Select'} ${asset.name}` : asset.name}
      aria-pressed={selecting ? picked : undefined}
      onClick={() => {
        if (selecting) return onPick?.();
        // With a frame selected, the photo goes into the frame (Canva-style).
        const frame = selectedFrame();
        if (frame) void fillFrame(frame.id, `${ASSET_PREFIX}${asset.id}`, natural);
        else addImageFromAsset(asset.id, natural);
      }}
    >
      {url && <img src={url} alt={asset.name} draggable={false} />}
      {selecting && <span className="upload-check" aria-hidden="true">{picked ? '✓' : ''}</span>}
    </button>
  );
}
