import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Moveable from 'react-moveable';
import Selecto from 'react-selecto';
import { getCurrentSlide, hasClipboard, useEditor } from '../../store/editorStore';
import { ElementView } from '../../render/ElementView';
import { SlideBackdrop } from '../../render/SlideView';
import { TextEditor } from './TextEditor';
import { textStyle } from '../../model/factories';
import type { SlideElement } from '../../model/types';
import { openContextMenu } from '../../ui/ContextMenu';
import { addImageFiles } from '../imageImport';
import { canChangeToFrame, changeToFrame, fillFrame, frameAt, removeFrame } from '../tools/frameActions';
import { openExport } from '../../io/render/ExportDialog';
import { openTool } from '../tools/Tools';
import { removeSelectedBackgrounds } from '../../ai/bg/removeBackground';
import { saveImageAsset, ASSET_PREFIX } from '../../storage/assets';
import { SlideNumberContext } from '../../render/objects';
import { DrawOverlay, useDraw } from '../draw/DrawTool';
import { openChartEditor } from '../objects/ChartEditor';
import { clickNumbers } from '../../animation/schedule';
import type { Slide } from '../../model/types';
import { gridSize, useViewOptions } from '../viewOptions';

/** PowerPoint-style order badges on animated elements (shown while the Animate panel is open). */
function AnimBadges({ slide, scale }: { slide: Slide; scale: number }) {
  const numbers = clickNumbers(slide.timeline);
  const byElement = new Map<string, { n: number; type: string }[]>();
  for (const s of slide.timeline) {
    const list = byElement.get(s.elementId) ?? [];
    list.push({ n: numbers.get(s.id) ?? 0, type: s.type });
    byElement.set(s.elementId, list);
  }
  return (
    <>
      {slide.elements.map((el) => {
        const list = byElement.get(el.id);
        if (!list) return null;
        return (
          <div
            key={el.id}
            className="anim-badges"
            style={{ left: el.x, top: el.y, transform: `scale(${1 / scale}) translateX(-100%)` }}
          >
            {list.map((b, i) => (
              <span key={i} className={`anim-badge fx-${b.type}`}>{b.n}</span>
            ))}
          </div>
        );
      })}
    </>
  );
}

interface Geometry {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
}

/** Read an element's geometry back from the inline styles Moveable wrote during a gesture. */
function readGeometry(t: HTMLElement | SVGElement): Geometry {
  const s = (t as HTMLElement).style;
  const tf = s.transform;
  const rot = /rotate\((-?[\d.e-]+)deg\)/.exec(tf);
  const tr = /translate\((-?[\d.e-]+)px,\s*(-?[\d.e-]+)px\)/.exec(tf);
  return {
    id: (t as HTMLElement).dataset.id!,
    x: parseFloat(s.left) + (tr ? +tr[1] : 0),
    y: parseFloat(s.top) + (tr ? +tr[2] : 0),
    w: parseFloat(s.width),
    h: parseFloat(s.height),
    rotation: rot ? +rot[1] : 0,
  };
}

const round = (v: number) => Math.round(v * 10) / 10;
const normAngle = (deg: number) => round(((deg % 360) + 360) % 360);

export function SlideCanvas() {
  const deck = useEditor((s) => s.deck)!;
  const slide = useEditor(getCurrentSlide)!;
  const selectedIds = useEditor((s) => s.selectedIds);
  const editingId = useEditor((s) => s.editingId);
  const zoom = useEditor((s) => s.zoom);
  const fit = useEditor((s) => s.fit);
  const showAnimBadges = useEditor((s) => s.panel === 'animate');
  const drawing = useEditor((s) => s.panel === 'draw');
  const { gridlines, guides, snapToGrid } = useViewOptions();
  const grid = gridSize(deck.size.w);
  useEffect(() => {
    // Entering draw mode: clear the selection and start a fresh drawing.
    if (drawing) {
      useEditor.getState().select([]);
      useDraw.setState({ sessionId: null });
    }
  }, [drawing]);

  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const slideRef = useRef<HTMLDivElement>(null);
  const moveableRef = useRef<Moveable>(null);
  const [targets, setTargets] = useState<HTMLElement[]>([]);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });

  // ---- Zoom to fit the available space ----
  useLayoutEffect(() => {
    if (!scrollEl) return;
    const ro = new ResizeObserver(([entry]) =>
      setViewport({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    ro.observe(scrollEl);
    return () => ro.disconnect();
  }, [scrollEl]);

  const fitScale = viewport.w
    ? Math.max(0.05, Math.min((viewport.w - 64) / deck.size.w, (viewport.h - 64) / deck.size.h))
    : 0;
  useEffect(() => {
    if (fit && fitScale > 0) useEditor.getState().setZoom(fitScale, true);
  }, [fit, fitScale]);
  const scale = zoom;

  // ---- Map selected ids to DOM nodes for Moveable ----
  useLayoutEffect(() => {
    const root = slideRef.current;
    if (!root) return;
    const els = selectedIds
      .map((id) => root.querySelector<HTMLElement>(`:scope > .sc-el[data-id="${CSS.escape(id)}"]`))
      .filter((e): e is HTMLElement => !!e);
    setTargets(els);
  }, [selectedIds, slide]);

  useLayoutEffect(() => {
    moveableRef.current?.updateRect();
  }, [slide, scale, targets]);

  const selected = useMemo(
    () => slide.elements.filter((e) => selectedIds.includes(e.id)),
    [slide, selectedIds],
  );
  const anyLocked = selected.some((e) => e.locked);
  const keepRatio = selected.length > 0 && selected.every((e) => e.type === 'image');

  const elementGuidelines = useMemo(() => {
    const root = slideRef.current;
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>(':scope > .sc-el')).filter(
      (el) => !selectedIds.includes(el.dataset.id ?? ''),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, slide, targets]);

  const commit = useCallback(
    (ts: (HTMLElement | SVGElement)[]) => {
      const geoms = ts.map(readGeometry);
      const { update, currentSlideId } = useEditor.getState();
      update((d) => {
        const s = d.slides.find((x) => x.id === currentSlideId) ?? d.slides[0];
        for (const g of geoms) {
          const el = s.elements.find((e) => e.id === g.id);
          if (!el) continue;
          el.x = round(g.x);
          el.y = round(g.y);
          el.w = Math.max(1, round(g.w));
          el.h = Math.max(1, round(g.h));
          el.rotation = normAngle(g.rotation);
        }
      });
    },
    [],
  );

  const onTableCell = useCallback((id: string, r: number, c: number, html: string) => {
    useEditor.getState().updateElements(
      [id],
      (el) => {
        if (el.type === 'table' && el.rows[r]?.[c] && el.rows[r][c].html !== html) el.rows[r][c].html = html;
      },
      `table-${id}`,
    );
  }, []);

  // ---- Double-click to edit text (also adds text to shapes) ----
  const startEditing = useCallback(
    (el: SlideElement) => {
      if (el.locked) return;
      const st = useEditor.getState();
      if (el.type === 'shape' && !el.style) {
        st.updateElements([el.id], {
          html: '',
          style: textStyle(deck.theme, { align: 'center', verticalAlign: 'middle', color: '#ffffff' }),
        } as Partial<SlideElement>);
      }
      if (el.type === 'text' || el.type === 'shape' || el.type === 'table') st.setEditing(el.id);
      if (el.type === 'chart') openChartEditor(el.id);
    },
    [deck.theme],
  );

  const elementMenu = (e: React.MouseEvent, el: SlideElement) => {
    const st = useEditor.getState();
    if (!st.selectedIds.includes(el.id)) st.select([el.id]);
    const selected = slide.elements.filter((x) => useEditor.getState().selectedIds.includes(x.id));
    const images = selected.filter((x) => x.type === 'image' && x.src);
    const frame = selected.length === 1 && el.type === 'image' && el.frame ? el : null;
    openContextMenu(e, [
      ...(canChangeToFrame(selected) ? [{ label: 'Change to frame', onClick: () => void changeToFrame() }] : []),
      ...(frame ? [{ label: 'Remove frame', onClick: () => removeFrame(frame.id) }] : []),
      ...(images.length && images.length === selected.length
        ? [{ label: images.length > 1 ? `Remove background (${images.length} images)` : 'Remove background', onClick: () => void removeSelectedBackgrounds() }]
        : []),
      { label: selected.length > 1 ? 'Download selection as image' : 'Download as image', onClick: () => openExport('png', { selection: true }) },
      { label: 'Save to Brand Kit', onClick: () => openTool('saveBrand') },
      'separator',
      { label: 'Copy', shortcut: 'Ctrl+C', onClick: st.copy },
      { label: 'Cut', shortcut: 'Ctrl+X', onClick: st.cut },
      { label: 'Paste', shortcut: 'Ctrl+V', onClick: st.paste, disabled: !hasClipboard() },
      { label: 'Duplicate', shortcut: 'Ctrl+D', onClick: st.duplicateSelected },
      'separator',
      { label: 'Bring to front', shortcut: 'Ctrl+Shift+]', onClick: () => st.reorder('front') },
      { label: 'Bring forward', shortcut: 'Ctrl+]', onClick: () => st.reorder('forward') },
      { label: 'Send backward', shortcut: 'Ctrl+[', onClick: () => st.reorder('backward') },
      { label: 'Send to back', shortcut: 'Ctrl+Shift+[', onClick: () => st.reorder('back') },
      'separator',
      {
        label: el.locked ? 'Unlock' : 'Lock',
        onClick: () => st.updateElements(useEditor.getState().selectedIds, { locked: !el.locked }),
      },
      { label: 'Delete', shortcut: 'Del', onClick: st.deleteSelected, danger: true },
    ]);
  };

  const canvasMenu = (e: React.MouseEvent) => {
    const node = (e.target as HTMLElement).closest<HTMLElement>('.sc-canvas-slide > .sc-el');
    const hit = node && slide.elements.find((x) => x.id === node.dataset.id);
    if (hit) return elementMenu(e, hit);
    const st = useEditor.getState();
    openContextMenu(e, [
      { label: 'Paste', shortcut: 'Ctrl+V', onClick: st.paste, disabled: !hasClipboard() },
      { label: 'Select all', shortcut: 'Ctrl+A', onClick: st.selectAll },
      'separator',
      { label: 'New slide', shortcut: 'Ctrl+M', onClick: () => st.addSlide() },
      { label: 'Duplicate slide', onClick: () => st.duplicateSlides([slide.id]) },
    ]);
  };

  // ---- Drop image files onto the slide ----
  const onDrop = (e: React.DragEvent) => {
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    if (!files.length || !slideRef.current) return;
    e.preventDefault();
    const r = slideRef.current.getBoundingClientRect();
    const at = { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
    // Dropping a photo onto a frame fills the frame instead of adding a new picture.
    const frame = frameAt(at);
    if (frame) {
      void saveImageAsset(files[0], files[0].name).then((rec) => {
        void fillFrame(frame.id, `${ASSET_PREFIX}${rec.id}`, rec.width && rec.height ? { w: rec.width, h: rec.height } : undefined);
        useEditor.getState().select([frame.id]);
      });
      return;
    }
    void addImageFiles(files, at);
  };

  const stageW = deck.size.w * scale;
  const stageH = deck.size.h * scale;

  return (
    <div
      ref={setScrollEl}
      className="canvas-scroll"
      onContextMenu={canvasMenu}
      onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
      onDrop={onDrop}
    >
      <div className="canvas-stage" style={{ width: stageW + 64, height: stageH + 64 }}>
        <div className="slide-frame" style={{ width: stageW, height: stageH }}>
          <div
            ref={slideRef}
            className="sc-slide sc-canvas-slide"
            style={{ width: deck.size.w, height: deck.size.h, transform: `scale(${scale})` }}
          >
            <SlideNumberContext.Provider value={{ index: Math.max(0, deck.slides.findIndex((x) => x.id === slide.id)), total: deck.slides.length }}>
            <SlideBackdrop deck={deck} slide={slide} />
            {slide.elements.map((el) => (
              <ElementView
                key={el.id}
                el={el}
                showPrompts
                editingSlot={
                  editingId === el.id && (el.type === 'text' || el.type === 'shape') ? (
                    <TextEditor el={el} />
                  ) : undefined
                }
                onDoubleClick={() => startEditing(el)}
                tableEditing={editingId === el.id && el.type === 'table'}
                onTableCell={onTableCell}
              />
            ))}
            </SlideNumberContext.Provider>
            {gridlines && (
              <div
                className="canvas-grid"
                aria-hidden="true"
                style={{
                  backgroundImage: `linear-gradient(to right, rgba(100,116,139,.35) ${1 / scale}px, transparent ${1 / scale}px), linear-gradient(to bottom, rgba(100,116,139,.35) ${1 / scale}px, transparent ${1 / scale}px)`,
                  backgroundSize: `${grid}px ${grid}px`,
                }}
              />
            )}
            {guides && (
              <>
                <div className="canvas-guide v" aria-hidden="true" style={{ borderLeftWidth: 2 / scale }} />
                <div className="canvas-guide h" aria-hidden="true" style={{ borderTopWidth: 2 / scale }} />
              </>
            )}
            {showAnimBadges && <AnimBadges slide={slide} scale={scale} />}
            {drawing && <DrawOverlay scale={scale} width={deck.size.w} height={deck.size.h} />}
            <Moveable
              ref={moveableRef}
              target={targets}
              zoom={1 / scale}
              origin={false}
              draggable={!anyLocked && !editingId}
              resizable={!anyLocked}
              rotatable={!anyLocked && !editingId}
              keepRatio={keepRatio}
              rotationPosition="bottom"
              throttleRotate={0}
              snappable
              snapThreshold={6}
              snapRotationDegrees={[0, 45, 90, 135, 180, 225, 270, 315]}
              snapRotationThreshold={4}
              isDisplaySnapDigit
              snapGap
              snapGridWidth={gridlines && snapToGrid ? grid : 0}
              snapGridHeight={gridlines && snapToGrid ? grid : 0}
              snapDirections={{ top: true, left: true, bottom: true, right: true, center: true, middle: true }}
              elementSnapDirections={{ top: true, left: true, bottom: true, right: true, center: true, middle: true }}
              verticalGuidelines={[0, deck.size.w / 2, deck.size.w]}
              horizontalGuidelines={[0, deck.size.h / 2, deck.size.h]}
              elementGuidelines={elementGuidelines}
              onDrag={(e) => {
                e.target.style.left = `${e.left}px`;
                e.target.style.top = `${e.top}px`;
              }}
              onDragEnd={(e) => e.isDrag && commit([e.target])}
              onDragGroup={(e) =>
                e.events.forEach((ev) => {
                  ev.target.style.left = `${ev.left}px`;
                  ev.target.style.top = `${ev.top}px`;
                })
              }
              onDragGroupEnd={(e) => e.isDrag && commit(e.targets)}
              onResize={(e) => {
                e.target.style.width = `${e.width}px`;
                e.target.style.height = `${e.height}px`;
                e.target.style.left = `${e.drag.left}px`;
                e.target.style.top = `${e.drag.top}px`;
              }}
              onResizeEnd={(e) => e.lastEvent && commit([e.target])}
              onResizeGroup={(e) =>
                e.events.forEach((ev) => {
                  ev.target.style.width = `${ev.width}px`;
                  ev.target.style.height = `${ev.height}px`;
                  ev.target.style.left = `${ev.drag.left}px`;
                  ev.target.style.top = `${ev.drag.top}px`;
                })
              }
              onResizeGroupEnd={(e) => e.lastEvent && commit(e.targets)}
              onRotate={(e) => {
                e.target.style.transform = e.drag.transform;
              }}
              onRotateEnd={(e) => e.lastEvent && commit([e.target])}
              onRotateGroup={(e) =>
                e.events.forEach((ev) => {
                  ev.target.style.transform = ev.drag.transform;
                })
              }
              onRotateGroupEnd={(e) => e.lastEvent && commit(e.targets)}
            />
          </div>
        </div>
      </div>
      {scrollEl && (
        <Selecto
          container={scrollEl}
          dragContainer={scrollEl}
          rootContainer={scrollEl}
          selectableTargets={['.sc-canvas-slide > .sc-el']}
          hitRate={0}
          selectByClick
          selectFromInside={false}
          toggleContinueSelect={['shift']}
          ratio={0}
          onDragStart={(e) => {
            const target = e.inputEvent.target as HTMLElement;
            if (e.inputEvent.button === 2) return e.stop();
            if (
              target.closest('.ProseMirror') ||
              target.closest('.sc-table-editing') ||
              target.closest('.draw-overlay') ||
              moveableRef.current?.isMoveableElement(target) ||
              targets.some((t) => t === target || t.contains(target))
            ) {
              e.stop();
            }
          }}
          onSelectEnd={(e) => {
            const ids = e.selected.map((el) => (el as HTMLElement).dataset.id!).filter(Boolean);
            useEditor.getState().select(ids);
            if (e.isDragStart && ids.length) {
              e.inputEvent.preventDefault();
              moveableRef.current?.waitToChangeTarget().then(() => {
                moveableRef.current?.dragStart(e.inputEvent);
              });
            }
          }}
        />
      )}
    </div>
  );
}
