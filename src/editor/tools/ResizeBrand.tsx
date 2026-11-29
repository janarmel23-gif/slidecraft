import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { SLIDE_SIZES, uid, createImage } from '../../model/factories';
import type { Presentation, SlideElement } from '../../model/types';
import { db, type BrandKitRecord } from '../../storage/db';
import { ASSET_PREFIX, saveImageAsset, useAssetUrl } from '../../storage/assets';
import { navigate } from '../../app/router';
import { Modal } from '../../ui/Modal';
import { Icon } from '../../ui/Icon';
import { FONTS } from '../toolbar/ContextToolbar';
import { applyBrandToDeck, resizeDeck } from './logic';
import { openTool, useTools } from './Tools';
import { showNotice } from '../../io/pptx/browser';
import { SlideThumb } from '../../render/SlideView';

type SizeKey = keyof typeof SLIDE_SIZES;

// ------------------------------------------------------------------ Magic Resize
function ResizeDialog() {
  const deck = useEditor((s) => s.deck)!;
  const [w, setW] = useState(deck.size.w);
  const [h, setH] = useState(deck.size.h);
  const close = () => openTool(null);
  const valid = w >= 200 && h >= 200 && w <= 8000 && h <= 8000;
  const pick = (k: SizeKey) => {
    setW(SLIDE_SIZES[k].w);
    setH(SLIDE_SIZES[k].h);
  };
  const copy = async () => {
    const now = Date.now();
    const out: Presentation = { ...resizeDeck(deck, { w, h }), id: uid(), title: `${deck.title} (${w}×${h})`, createdAt: now, updatedAt: now, drive: undefined };
    await db.decks.put(out);
    close();
    navigate({ name: 'edit', id: out.id });
  };
  const inPlace = () => {
    const resized = resizeDeck(deck, { w, h });
    useEditor.getState().update((d) => {
      d.size = resized.size;
      d.slides = resized.slides;
      d.layouts = resized.layouts;
      d.masters = resized.masters;
    });
    useEditor.getState().setZoom(1, true);
    close();
  };
  return (
    <Modal title="Magic Resize" onClose={close}>
      <div className="resize-dialog">
        <p className="muted">Change the format of your design. Everything scales together, so the layout stays intact.</p>
        <div className="resize-grid">
          {(Object.keys(SLIDE_SIZES) as SizeKey[]).map((k) => {
            const s = SLIDE_SIZES[k];
            const active = s.w === w && s.h === h;
            const ratio = s.w / s.h;
            return (
              <button key={k} className={`resize-opt ${active ? 'active' : ''}`} onClick={() => pick(k)}>
                <span className="resize-shape" style={{ width: ratio >= 1 ? 54 : 54 * ratio, height: ratio >= 1 ? 54 / ratio : 54 }} />
                <span>{s.label}</span>
                <span className="muted small">{s.w}×{s.h}</span>
              </button>
            );
          })}
        </div>
        <div className="row gap">
          <label className="field grow">
            <span>Width (px)</span>
            <input type="number" value={w} min={200} max={8000} onChange={(e) => setW(Number(e.target.value))} />
          </label>
          <label className="field grow">
            <span>Height (px)</span>
            <input type="number" value={h} min={200} max={8000} onChange={(e) => setH(Number(e.target.value))} />
          </label>
        </div>
        <div className="row gap">
          <span className="grow" />
          <button className="btn" disabled={!valid} onClick={inPlace}>Resize this design</button>
          <button className="btn primary" disabled={!valid} onClick={() => void copy()}>
            <Icon name="copy" size={14} /> Copy &amp; resize
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ Brand Kit
const KIT_ID = 'default';
const emptyKit = (): BrandKitRecord => ({ id: KIT_ID, name: 'My brand', colors: ['#7c3aed', '#06b6d4', '#f59e0b', '#111827'], headingFont: 'Montserrat', bodyFont: 'Inter', logoAssetIds: [], updatedAt: Date.now() });

/** One shared copy of the Brand Kit, so every panel updates when it changes. */
const useKitStore = create<{ kit: BrandKitRecord | null }>(() => ({ kit: null }));
let kitLoading: Promise<BrandKitRecord> | null = null;
function loadKit(): Promise<BrandKitRecord> {
  const have = useKitStore.getState().kit;
  if (have) return Promise.resolve(have);
  kitLoading ??= db.brandKits.get(KIT_ID).then((k) => {
    const kit = useKitStore.getState().kit ?? k ?? emptyKit();
    useKitStore.setState({ kit });
    return kit;
  });
  return kitLoading;
}
export function saveKit(k: BrandKitRecord) {
  const next = { ...k, updatedAt: Date.now() };
  useKitStore.setState({ kit: next });
  void db.brandKits.put(next);
}

export function useBrandKit(): [BrandKitRecord | null, (k: BrandKitRecord) => void] {
  const kit = useKitStore((s) => s.kit);
  useEffect(() => {
    void loadKit();
  }, []);
  return [kit, saveKit];
}

/** Add an uploaded picture to the Brand Kit's logos. */
export async function addLogoToKit(assetId: string) {
  await loadKit();
  const latest = useKitStore.getState().kit ?? emptyKit();
  saveKit({ ...latest, logoAssetIds: [...latest.logoAssetIds.filter((x) => x !== assetId), assetId] });
}

function Logo({ id, onClick, onRemove }: { id: string; onClick?: () => void; onRemove?: () => void }) {
  const url = useAssetUrl(`${ASSET_PREFIX}${id}`);
  return (
    <div className="brand-logo">
      <button onClick={onClick} title="Add to slide">{url && <img src={url} alt="Logo" />}</button>
      {onRemove && (
        <button className="icon-btn tiny brand-logo-x" title="Remove logo" onClick={onRemove}>
          <Icon name="x" size={12} />
        </button>
      )}
    </div>
  );
}

function insertLogo(id: string) {
  void db.assets.get(id).then((rec) => {
    const deck = useEditor.getState().deck;
    if (!rec || !deck) return;
    const el = createImage(`${ASSET_PREFIX}${id}`, { w: rec.width ?? 400, h: rec.height ?? 200 }, deck.size);
    const s = (deck.size.h * 0.12) / el.h;
    el.w = Math.round(el.w * s);
    el.h = Math.round(el.h * s);
    el.x = deck.size.w - el.w - Math.round(deck.size.w * 0.03);
    el.y = Math.round(deck.size.h * 0.04);
    el.name = 'Logo';
    useEditor.getState().addElement(el);
  });
}

/** Apply a brand colour to whatever is selected (text colour, shape fill, icon colour…). */
function applyColor(color: string) {
  const st = useEditor.getState();
  st.updateElements(
    st.selectedIds,
    (el) => {
      if (el.type === 'shape') el.fill = color;
      else if (el.type === 'line') el.stroke = color;
      else if (el.type === 'icon') el.color = color;
      else if (el.type === 'table') el.headerFill = color;
      else if ('style' in el && el.style) el.style.color = color;
    },
    'brand-color',
  );
}

function BrandKitDialog() {
  const [kit, save] = useBrandKit();
  const fileRef = useRef<HTMLInputElement>(null);
  const [applied, setApplied] = useState(false);
  const close = () => openTool(null);
  if (!kit) return null;
  return (
    <Modal title="Brand Kit" onClose={close}>
      <div className="brand-dialog">
        <h3>Brand colours</h3>
        <div className="swatches">
          {kit.colors.map((c, i) => (
            <label key={i} className="swatch brand-swatch" style={{ background: c }} title={c}>
              <input type="color" value={c} onChange={(e) => save({ ...kit, colors: kit.colors.map((x, j) => (j === i ? e.target.value : x)) })} />
              <button className="brand-x" title="Remove colour" onClick={(e) => { e.preventDefault(); save({ ...kit, colors: kit.colors.filter((_, j) => j !== i) }); }}>×</button>
            </label>
          ))}
          {kit.colors.length < 10 && (
            <button className="swatch add-swatch" title="Add colour" onClick={() => save({ ...kit, colors: [...kit.colors, '#ec4899'] })}>+</button>
          )}
        </div>
        <h3>Brand fonts</h3>
        <div className="row gap">
          <label className="field grow">
            <span>Headings</span>
            <select className="tb-select" value={kit.headingFont} onChange={(e) => save({ ...kit, headingFont: e.target.value })} style={{ fontFamily: kit.headingFont }}>
              {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
          <label className="field grow">
            <span>Body</span>
            <select className="tb-select" value={kit.bodyFont} onChange={(e) => save({ ...kit, bodyFont: e.target.value })} style={{ fontFamily: kit.bodyFont }}>
              {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
        </div>
        <div className="brand-font-preview">
          <span style={{ fontFamily: kit.headingFont }}>Heading Aa</span>
          <span style={{ fontFamily: kit.bodyFont }}>Body text looks like this.</span>
        </div>
        <h3>Logos</h3>
        <div className="brand-logos">
          {kit.logoAssetIds.map((id) => (
            <Logo key={id} id={id} onClick={() => insertLogo(id)} onRemove={() => save({ ...kit, logoAssetIds: kit.logoAssetIds.filter((x) => x !== id) })} />
          ))}
          <button className="brand-logo add" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" /> Upload logo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const rec = await saveImageAsset(f, f.name);
              save({ ...kit, logoAssetIds: [...kit.logoAssetIds, rec.id] });
            }}
          />
        </div>
        {applied && <p className="success-text">Brand applied to every slide. Ctrl+Z undoes it.</p>}
        <div className="row gap">
          <span className="grow" />
          <button className="btn" onClick={close}>Close</button>
          <button
            className="btn primary"
            onClick={() => {
              useEditor.getState().update((d) => applyBrandToDeck(d as Presentation, kit));
              setApplied(true);
            }}
          >
            Apply brand to this presentation
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Compact Brand Kit for the Design tab: click colours, fonts and logos to use them. */
export function BrandKitSection() {
  const [kit] = useBrandKit();
  const hasSelection = useEditor((s) => s.selectedIds.length > 0);
  if (!kit) return null;
  return (
    <>
      <div className="row gap">
        <h3 className="grow">Brand Kit</h3>
        <button className="btn small ghost" onClick={() => openTool('brand')}>Edit</button>
      </div>
      <div className="swatches">
        {kit.colors.map((c, i) => (
          <button key={i} className="swatch" style={{ background: c }} title={hasSelection ? `Apply ${c} to the selection` : 'Select an element first'} disabled={!hasSelection} onClick={() => applyColor(c)} />
        ))}
      </div>
      <div className="row gap wrap">
        <button
          className="btn small"
          disabled={!hasSelection}
          style={{ fontFamily: kit.headingFont }}
          onClick={() => {
            const st = useEditor.getState();
            st.updateElements(st.selectedIds, (el) => void ('style' in el && el.style && (el.style.fontFamily = kit.headingFont)));
          }}
        >
          {kit.headingFont}
        </button>
        <button
          className="btn small"
          disabled={!hasSelection}
          style={{ fontFamily: kit.bodyFont }}
          onClick={() => {
            const st = useEditor.getState();
            st.updateElements(st.selectedIds, (el) => void ('style' in el && el.style && (el.style.fontFamily = kit.bodyFont)));
          }}
        >
          {kit.bodyFont}
        </button>
      </div>
      {kit.logoAssetIds.length > 0 && (
        <div className="brand-logos small">
          {kit.logoAssetIds.map((id) => (
            <Logo key={id} id={id} onClick={() => insertLogo(id)} />
          ))}
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------------ Save to Brand Kit
/**
 * Canva's "Share → Brand Kit": save the selected element(s) or a whole page straight into the
 * Brand Kit's logos, without downloading and re-uploading.
 */
function SaveToBrandDialog() {
  const deck = useEditor((s) => s.deck)!;
  const current = useEditor(getCurrentSlide);
  const selectedIds = useEditor((s) => s.selectedIds);
  const [kit] = useBrandKit();
  const selection: SlideElement[] = (current?.elements ?? []).filter((e) => selectedIds.includes(e.id));
  const currentIndex = Math.max(0, deck.slides.findIndex((s) => s.id === current?.id));
  const [source, setSource] = useState<'selection' | 'page'>(selection.length ? 'selection' : 'page');
  const [page, setPage] = useState(currentIndex);
  const [format, setFormat] = useState<'png' | 'jpg'>('png');
  const [transparent, setTransparent] = useState(selection.length > 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => openTool(null);
  const slide = deck.slides[page] ?? deck.slides[0];

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const { exportSelectionImage, exportImages } = await import('../../io/render/rasterize');
      let blob: Blob;
      let name: string;
      if (source === 'selection') {
        blob = await exportSelectionImage(deck, selection, format, { pixelRatio: 2, transparent, maxSide: 2000 });
        name = selection.length === 1 ? selection[0].name || 'Logo' : 'Logo';
      } else {
        const ratio = Math.min(1, 2000 / Math.max(deck.size.w, deck.size.h));
        blob = (await exportImages(deck, [slide], format, { pixelRatio: ratio, transparent })).blob;
        name = `${deck.title} · page ${page + 1}`;
      }
      const rec = await saveImageAsset(blob, `${name}.${format}`);
      await addLogoToKit(rec.id);
      close();
      showNotice('Saved to your Brand Kit', ['Find it in Design → Brand Kit → Logos, ready to use in any presentation.']);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Save to Brand Kit" onClose={close}>
      <div className="export-dialog save-brand">
        <p className="muted">Save a logo you designed here straight to your Brand Kit. No need to download and upload it again.</p>
        <fieldset className="export-field">
          <legend>What to save</legend>
          <label className={selection.length ? undefined : 'muted'}>
            <input
              type="radio"
              disabled={!selection.length}
              checked={source === 'selection'}
              onChange={() => {
                setSource('selection');
                setTransparent(format === 'png');
              }}
            />{' '}
            {selection.length > 1
              ? `Selected elements (${selection.length})`
              : selection.length
                ? `Selected element: ${selection[0].name}`
                : 'Selected elements · select some on the slide first'}
          </label>
          <label className="row gap">
            <input
              type="radio"
              checked={source === 'page'}
              onChange={() => {
                setSource('page');
                setTransparent(false);
              }}
            />{' '}
            Page
            <select
              className="tb-select"
              value={page}
              aria-label="Page to save"
              onChange={(e) => {
                setSource('page');
                setPage(Number(e.target.value));
              }}
            >
              {deck.slides.map((_, i) => (
                <option key={i} value={i}>
                  Page {i + 1}
                </option>
              ))}
            </select>
          </label>
          {source === 'page' && slide && (
            <div className="save-brand-preview">
              <SlideThumb deck={deck} slide={slide} width={180} />
            </div>
          )}
        </fieldset>
        <fieldset className="export-field">
          <legend>File type</legend>
          <div className="seg">
            <button className={format === 'png' ? 'active' : ''} onClick={() => setFormat('png')}>PNG</button>
            <button
              className={format === 'jpg' ? 'active' : ''}
              onClick={() => {
                setFormat('jpg');
                setTransparent(false);
              }}
            >
              JPG
            </button>
          </div>
          <label className={format === 'png' ? undefined : 'muted'}>
            <input type="checkbox" disabled={format !== 'png'} checked={format === 'png' && transparent} onChange={(e) => setTransparent(e.target.checked)} /> Transparent background
          </label>
        </fieldset>
        <fieldset className="export-field">
          <legend>Save to</legend>
          <div className="row gap">
            <label className="field grow">
              <span>Brand Kit</span>
              <select className="tb-select" value={KIT_ID} disabled>
                <option value={KIT_ID}>{kit?.name ?? 'My brand'}</option>
              </select>
            </label>
            <label className="field grow">
              <span>Folder</span>
              <select className="tb-select" value="logos" disabled>
                <option value="logos">Logos</option>
              </select>
            </label>
          </div>
        </fieldset>
        {error && <p className="error small" role="alert">{error}</p>}
        <div className="row gap">
          <span className="grow muted small" role="status">{busy ? 'Saving…' : ''}</span>
          <button className="btn" onClick={close}>Cancel</button>
          <button className="btn primary" disabled={busy || (source === 'selection' && !selection.length)} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function ResizeBrandHost() {
  const dialog = useTools((s) => s.dialog);
  const slide = useEditor(getCurrentSlide);
  if (!slide) return null;
  return (
    <>
      {dialog === 'resize' && <ResizeDialog />}
      {dialog === 'brand' && <BrandKitDialog />}
      {dialog === 'saveBrand' && <SaveToBrandDialog />}
    </>
  );
}
