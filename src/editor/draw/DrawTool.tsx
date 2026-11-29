import { useRef, useState } from 'react';
import { create } from 'zustand';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { uid } from '../../model/factories';
import type { DrawingElement } from '../../model/types';
import { strokePath } from '../../render/objects';

export type PenKind = 'pen' | 'marker' | 'highlighter' | 'signature';
export const PENS: Record<PenKind, { label: string; width: number; opacity: number; color: string; icon: string }> = {
  pen: { label: 'Pen', width: 5, opacity: 1, color: '#111827', icon: '🖊️' },
  marker: { label: 'Marker', width: 14, opacity: 1, color: '#7c3aed', icon: '🖍️' },
  highlighter: { label: 'Highlighter', width: 34, opacity: 0.38, color: '#facc15', icon: '🖌️' },
  signature: { label: 'Signature', width: 3.5, opacity: 1, color: '#1e3a8a', icon: '✍️' },
};
export const INK_COLORS = ['#111827', '#ffffff', '#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#7c3aed', '#ec4899'];

export const useDraw = create<{ pen: PenKind; color: string; width: number; sessionId: string | null }>(() => ({
  pen: 'pen',
  color: PENS.pen.color,
  width: PENS.pen.width,
  sessionId: null,
}));

export function choosePen(pen: PenKind) {
  useDraw.setState({ pen, color: PENS[pen].color, width: PENS[pen].width });
}

/** Strokes drawn while the Draw panel is open join one drawing element (one undo step each). */
function commitStroke(slidePoints: number[]) {
  const { pen, color, width, sessionId } = useDraw.getState();
  const st = useEditor.getState();
  const slide = getCurrentSlide(st);
  if (!slide || slidePoints.length < 2) return;
  const opacity = PENS[pen].opacity;
  const existing = slide.elements.find((e) => e.id === sessionId && e.type === 'drawing') as DrawingElement | undefined;

  // Everything in slide coordinates, then fit a new box around all strokes.
  const strokes: { points: number[]; color: string; width: number; opacity: number }[] = [];
  if (existing) {
    const sx = existing.w / existing.viewW;
    const sy = existing.h / existing.viewH;
    for (const s of existing.strokes) strokes.push({ ...s, width: s.width * sx, points: s.points.map((v, i) => (i % 2 ? existing.y + v * sy : existing.x + v * sx)) });
  }
  strokes.push({ points: slidePoints, color, width, opacity });
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes) {
    const pad = s.width / 2 + 2;
    for (let i = 0; i < s.points.length; i += 2) {
      x0 = Math.min(x0, s.points[i] - pad);
      x1 = Math.max(x1, s.points[i] + pad);
      y0 = Math.min(y0, s.points[i + 1] - pad);
      y1 = Math.max(y1, s.points[i + 1] + pad);
    }
  }
  const w = Math.max(4, x1 - x0);
  const h = Math.max(4, y1 - y0);
  const local = strokes.map((s) => ({ ...s, points: s.points.map((v, i) => Math.round((i % 2 ? v - y0 : v - x0) * 10) / 10) }));
  const box = { x: Math.round(x0), y: Math.round(y0), w: Math.round(w), h: Math.round(h), viewW: Math.round(w), viewH: Math.round(h) };

  if (existing) {
    st.updateElements([existing.id], (el) => {
      if (el.type !== 'drawing') return;
      Object.assign(el, box);
      el.rotation = 0;
      el.strokes = local;
    });
  } else {
    const el: DrawingElement = { id: uid(), type: 'drawing', name: pen === 'signature' ? 'Signature' : 'Drawing', rotation: 0, opacity: 1, ...box, strokes: local };
    st.update((d) => {
      const s = d.slides.find((x) => x.id === st.currentSlideId) ?? d.slides[0];
      s.elements.push(el);
    });
    useDraw.setState({ sessionId: el.id });
  }
}

/** Transparent layer over the slide that turns pointer movement into ink. */
export function DrawOverlay({ scale, width, height }: { scale: number; width: number; height: number }) {
  const { color, width: penWidth, pen } = useDraw();
  const [live, setLive] = useState<number[] | null>(null);
  const points = useRef<number[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  const at = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / scale) * 10) / 10, Math.round(((e.clientY - r.top) / scale) * 10) / 10];
  };

  return (
    <div
      ref={ref}
      className="draw-overlay"
      style={{ width, height }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        points.current = at(e);
        setLive([...points.current]);
      }}
      onPointerMove={(e) => {
        if (!live) return;
        const [x, y] = at(e);
        const p = points.current;
        const dx = x - p[p.length - 2];
        const dy = y - p[p.length - 1];
        if (dx * dx + dy * dy < 4) return; // skip jitter
        p.push(x, y);
        setLive([...p]);
      }}
      onPointerUp={() => {
        if (!live) return;
        const p = points.current;
        if (p.length === 2) p.push(p[0] + 0.5, p[1] + 0.5); // a dot
        commitStroke(p);
        setLive(null);
      }}
    >
      {live && (
        <svg width={width} height={height} className="draw-live">
          <path d={strokePath(live)} fill="none" stroke={color} strokeWidth={penWidth} strokeOpacity={PENS[pen].opacity} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}

/** Left-panel tab: choose pen, colour and size. Drawing is on while this tab is open. */
export function DrawPanel() {
  const { pen, color, width } = useDraw();
  return (
    <div className="draw-panel">
      <p className="muted small">Draw directly on the slide. Each stroke can be undone with Ctrl+Z. Close this panel to go back to selecting.</p>
      <div className="pen-grid">
        {(Object.keys(PENS) as PenKind[]).map((k) => (
          <button key={k} className={`pen-pick ${pen === k ? 'active' : ''}`} onClick={() => choosePen(k)}>
            <span className="pen-icon">{PENS[k].icon}</span>
            <span>{PENS[k].label}</span>
          </button>
        ))}
      </div>
      <h3>Colour</h3>
      <div className="swatches">
        {INK_COLORS.map((c) => (
          <button key={c} className={`swatch ${color === c ? 'selected' : ''}`} style={{ background: c }} title={c} onClick={() => useDraw.setState({ color: c })} />
        ))}
        <label className="swatch custom" title="Custom colour">
          +
          <input type="color" value={color} onChange={(e) => useDraw.setState({ color: e.target.value })} />
        </label>
      </div>
      <h3>Size</h3>
      <label className="pop-slider">
        <span>Thickness</span>
        <input type="range" min={1} max={60} step={0.5} value={width} onChange={(e) => useDraw.setState({ width: Number(e.target.value) })} />
        <span className="tb-num">{width}</span>
      </label>
      <svg className="pen-preview" viewBox="0 0 240 60">
        <path d="M10 40 C 60 5, 100 60, 150 25 S 220 30, 230 20" fill="none" stroke={color} strokeWidth={Math.min(width, 40)} strokeOpacity={PENS[pen].opacity} strokeLinecap="round" />
      </svg>
      <button className="btn small block" onClick={() => useDraw.setState({ sessionId: null })}>
        Start a new drawing
      </button>
    </div>
  );
}
