import type { EffectContext, EffectDef } from './effects';

/**
 * Writing animations: text that is handwritten letter by letter with a moving pen, typed with
 * a blinking cursor, revealed word by word, highlighted with a marker, underlined, and lines
 * or shape outlines that are drawn on like a pen stroke.
 *
 * These need more than layer keyframes, so each effect has a `custom` runner that temporarily
 * splits the rendered text into spans (restored afterwards) and animates the pieces.
 */

export interface CustomRun {
  animations: Animation[];
  cleanup?: () => void;
}
export interface CustomArgs {
  layer: HTMLElement;
  ctx: EffectContext;
  delay: number;
  duration: number;
}

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

// ------------------------------------------------------------------ DOM helpers
function textRoot(layer: HTMLElement): HTMLElement | null {
  return layer.querySelector<HTMLElement>('.sc-text') ?? (layer.classList.contains('sc-text') ? layer : null);
}

/**
 * Wrap every word in an inline-block span (so words never break mid-way) and, optionally,
 * every letter in its own span. Returns the pieces and a function that restores the HTML.
 */
export function splitText(container: HTMLElement, mode: 'chars' | 'words'): { units: HTMLElement[]; restore: () => void } {
  const original = container.innerHTML;
  const doc = container.ownerDocument;
  const units: HTMLElement[] = [];
  const walker = doc.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    const text = node.textContent ?? '';
    if (!text.trim()) continue;
    const frag = doc.createDocumentFragment();
    for (const part of text.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        frag.appendChild(doc.createTextNode(part));
        continue;
      }
      const word = doc.createElement('span');
      word.className = 'sc-word';
      if (mode === 'words') {
        word.textContent = part;
        units.push(word);
      } else {
        for (const ch of Array.from(part)) {
          const c = doc.createElement('span');
          c.className = 'sc-char';
          c.textContent = ch;
          word.appendChild(c);
          units.push(c);
        }
      }
      frag.appendChild(word);
    }
    node.replaceWith(frag);
  }
  return { units, restore: () => (container.innerHTML = original) };
}

/** Position of each unit's bottom-right corner in the layer's own (unscaled) pixels. */
function positions(layer: HTMLElement, units: HTMLElement[]) {
  const box = layer.getBoundingClientRect();
  const scale = box.width / Math.max(1, layer.offsetWidth) || 1;
  return units.map((u) => {
    const r = u.getBoundingClientRect();
    return { x: (r.right - box.left) / scale, y: (r.bottom - box.top) / scale, h: r.height / scale };
  });
}

/** Override the "hidden until it starts" inline opacity for the duration of the effect. */
function showLayer(layer: HTMLElement, delay: number, duration: number) {
  return layer.animate([{ opacity: 1 }, { opacity: 1 }], { delay, duration: Math.max(1, duration), fill: 'forwards' });
}

function follower(layer: HTMLElement, glyph: string, className: string, size: number): HTMLElement {
  const el = layer.ownerDocument.createElement('span');
  el.className = className;
  el.textContent = glyph;
  Object.assign(el.style, { position: 'absolute', left: '0px', top: '0px', fontSize: `${size}px`, lineHeight: '1', pointerEvents: 'none', zIndex: '5', opacity: '0' });
  layer.appendChild(el);
  return el;
}

/** Keyframes that walk a follower (pen / caret) across the letters as they appear. */
function trail(points: { x: number; y: number; h: number }[], dx: number, dy: number): Keyframe[] {
  const n = points.length;
  const frames: Keyframe[] = [];
  points.forEach((p, i) => {
    frames.push({ offset: i / n, opacity: 1, transform: `translate(${(p.x + dx).toFixed(1)}px, ${(p.y + dy - p.h).toFixed(1)}px)` });
  });
  const last = points[n - 1];
  frames.push({ offset: 0.999, opacity: 1, transform: `translate(${(last.x + dx).toFixed(1)}px, ${(last.y + dy - last.h).toFixed(1)}px)` });
  frames.push({ offset: 1, opacity: 0, transform: `translate(${(last.x + dx).toFixed(1)}px, ${(last.y + dy - last.h).toFixed(1)}px)` });
  return frames;
}

// ------------------------------------------------------------------ Runners
function letters(args: CustomArgs, style: 'type' | 'write' | 'bounce'): CustomRun | null {
  const { layer, delay, duration } = args;
  const root = textRoot(layer);
  if (!root) return null;
  const { units, restore } = splitText(root, 'chars');
  if (!units.length) {
    restore();
    return null;
  }
  const n = units.length;
  const per = duration / n;
  const anims: Animation[] = [showLayer(layer, delay, duration + 600)];
  const frames: Record<typeof style, Keyframe[]> = {
    type: [{ opacity: 0 }, { opacity: 1 }],
    write: [
      { opacity: 0, transform: 'translateY(28%) scale(0.55) rotate(-10deg)', filter: 'blur(3px)' },
      { opacity: 1, transform: 'translateY(0) scale(1) rotate(0deg)', filter: 'blur(0px)' },
    ],
    bounce: [
      { offset: 0, opacity: 0, transform: 'translateY(-120%)' },
      { offset: 0.5, opacity: 1, transform: 'translateY(0)' },
      { offset: 0.7, transform: 'translateY(-25%)' },
      { offset: 0.85, transform: 'translateY(0)' },
      { offset: 0.93, transform: 'translateY(-7%)' },
      { offset: 1, opacity: 1, transform: 'translateY(0)' },
    ],
  };
  units.forEach((u, i) => {
    u.style.display = 'inline-block';
    const d = style === 'type' ? 1 : style === 'write' ? Math.max(120, per * 4) : 700;
    anims.push(u.animate(frames[style], { delay: delay + i * per, duration: d, easing: style === 'bounce' ? 'ease-out' : EASE_OUT, fill: 'both' }));
  });

  let extra: HTMLElement | null = null;
  if (style !== 'bounce') {
    const pts = positions(layer, units);
    const fontPx = parseFloat(getComputedStyle(root).fontSize) || 40;
    if (style === 'write') {
      // A pen glides along behind the letters.
      extra = follower(layer, '✍️', 'sc-pen', fontPx * 0.9);
      anims.push(extra.animate(trail(pts, -fontPx * 0.15, -fontPx * 0.15), { delay, duration: duration + per, easing: 'linear', fill: 'both' }));
    } else {
      // A typewriter cursor that blinks when typing finishes.
      extra = follower(layer, '▍', 'sc-caret', fontPx);
      Object.assign(extra.style, { color: getComputedStyle(root).color });
      const walk = trail(pts, 2, fontPx * 0.12).slice(0, -1);
      const blink: Keyframe[] = [0, 1, 0, 1, 0].map((o) => ({ opacity: o }));
      anims.push(extra.animate(walk, { delay, duration: duration + per, easing: 'steps(1, end)', fill: 'both' }));
      anims.push(extra.animate(blink, { delay: delay + duration + per, duration: 1200, easing: 'steps(1, end)', fill: 'forwards', composite: 'replace' }));
    }
  }
  return {
    animations: anims,
    cleanup: () => {
      restore();
      extra?.remove();
    },
  };
}

function words(args: CustomArgs): CustomRun | null {
  const { layer, delay, duration } = args;
  const root = textRoot(layer);
  if (!root) return null;
  const { units, restore } = splitText(root, 'words');
  if (!units.length) {
    restore();
    return null;
  }
  const per = duration / units.length;
  const anims: Animation[] = [showLayer(layer, delay, duration + 600)];
  units.forEach((u, i) => {
    anims.push(
      u.animate(
        [
          { opacity: 0, transform: 'translateY(45%)', filter: 'blur(4px)' },
          { opacity: 1, transform: 'translateY(0)', filter: 'blur(0px)' },
        ],
        { delay: delay + i * per, duration: Math.max(300, per * 2.5), easing: EASE_OUT, fill: 'both' },
      ),
    );
  });
  return { animations: anims, cleanup: restore };
}

/** Marker highlight or drawn underline sweeping under each line of text. */
function marker(args: CustomArgs, kind: 'highlight' | 'underline'): CustomRun | null {
  const { layer, delay, duration } = args;
  const root = textRoot(layer);
  if (!root) return null;
  const original = root.innerHTML;
  const blocks = root.querySelectorAll<HTMLElement>('p, li > p, h1, h2, h3');
  const targets = blocks.length ? Array.from(blocks) : [root];
  const spans: HTMLElement[] = [];
  for (const b of targets) {
    if (!b.textContent?.trim()) continue;
    const span = b.ownerDocument.createElement('span');
    span.className = 'sc-marker';
    while (b.firstChild) span.appendChild(b.firstChild);
    b.appendChild(span);
    Object.assign(span.style, {
      backgroundRepeat: 'no-repeat',
      backgroundImage:
        kind === 'highlight'
          ? 'linear-gradient(transparent 55%, rgba(253, 224, 71, 0.85) 55%, rgba(253, 224, 71, 0.85) 92%, transparent 92%)'
          : 'linear-gradient(currentColor, currentColor)',
      backgroundPosition: kind === 'highlight' ? '0 0' : '0 100%',
      backgroundSize: kind === 'highlight' ? '0% 100%' : '0% 0.09em',
      boxDecorationBreak: 'clone',
      WebkitBoxDecorationBreak: 'clone',
    } as Partial<CSSStyleDeclaration>);
    spans.push(span);
  }
  if (!spans.length) return null;
  const per = duration / spans.length;
  const end = kind === 'highlight' ? '100% 100%' : '100% 0.09em';
  const start = kind === 'highlight' ? '0% 100%' : '0% 0.09em';
  const anims = spans.map((sp, i) =>
    sp.animate([{ backgroundSize: start }, { backgroundSize: end }], { delay: delay + i * per, duration: per, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'both' }),
  );
  return { animations: anims, cleanup: () => (root.innerHTML = original) };
}

/** Lines and shape outlines drawn like a pen stroke; filled shapes then fill in. */
function draw(args: CustomArgs): CustomRun | null {
  const { layer, delay, duration } = args;
  const strokes = Array.from(layer.querySelectorAll<SVGGeometryElement>('svg line, svg path'));
  if (!strokes.length) return null;
  const anims: Animation[] = [showLayer(layer, delay, duration + 400)];
  const restores: (() => void)[] = [];
  for (const el of strokes) {
    if (el.closest('marker')) continue;
    const prev = {
      pathLength: el.getAttribute('pathLength'),
      dash: el.getAttribute('stroke-dasharray'),
      stroke: el.getAttribute('stroke'),
      width: el.getAttribute('stroke-width'),
    };
    const fill = el.getAttribute('fill');
    const hasStroke = prev.stroke && prev.stroke !== 'none' && Number(prev.width ?? 1) > 0;
    if (!hasStroke) {
      // Draw the outline in the fill colour, then fill it in.
      el.setAttribute('stroke', fill && fill !== 'none' ? fill : '#111827');
      el.setAttribute('stroke-width', '4');
    }
    el.setAttribute('pathLength', '1');
    el.setAttribute('stroke-dasharray', '1 1');
    restores.push(() => {
      for (const [k, v] of [['pathLength', prev.pathLength], ['stroke-dasharray', prev.dash], ['stroke', prev.stroke], ['stroke-width', prev.width]] as const) {
        if (v == null) el.removeAttribute(k);
        else el.setAttribute(k, v);
      }
    });
    anims.push(el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { delay, duration: duration * 0.75, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'both' }));
    if (el.localName === 'path' && fill && fill !== 'none') {
      anims.push(
        el.animate(
          [
            { offset: 0, fillOpacity: 0, strokeOpacity: 1 },
            { offset: 0.7, fillOpacity: 0, strokeOpacity: 1 },
            { offset: 1, fillOpacity: 1, strokeOpacity: hasStroke ? 1 : 0 },
          ],
          { delay, duration, easing: 'ease-out', fill: 'both' },
        ),
      );
    }
  }
  return { animations: anims, cleanup: () => restores.forEach((r) => r()) };
}

// ------------------------------------------------------------------ Catalog
const fallbackWipe = () => ({
  keyframes: [{ clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)' }],
  easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
});
const fallbackPulse = () => ({ keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], easing: 'ease-in-out' });

export const WRITING_EFFECTS: EffectDef[] = [
  { id: 'writeOn', label: 'Handwriting', type: 'entrance', group: 'writing', durationMs: 2200, wow: true, custom: (a) => letters(a, 'write'), build: fallbackWipe },
  { id: 'typeOn', label: 'Typewriter', type: 'entrance', group: 'writing', durationMs: 1800, custom: (a) => letters(a, 'type'), build: fallbackWipe },
  { id: 'wordByWord', label: 'Word by word', type: 'entrance', group: 'writing', durationMs: 1600, custom: words, build: fallbackWipe },
  { id: 'letterBounce', label: 'Letter bounce', type: 'entrance', group: 'writing', durationMs: 1400, wow: true, custom: (a) => letters(a, 'bounce'), build: fallbackWipe },
  { id: 'drawIn', label: 'Draw', type: 'entrance', group: 'writing', durationMs: 1500, wow: true, custom: draw, build: fallbackWipe },
  { id: 'highlighter', label: 'Highlighter', type: 'emphasis', group: 'writing', durationMs: 1200, custom: (a) => marker(a, 'highlight'), build: fallbackPulse },
  { id: 'underlineDraw', label: 'Underline', type: 'emphasis', group: 'writing', durationMs: 900, custom: (a) => marker(a, 'underline'), build: fallbackPulse },
];
