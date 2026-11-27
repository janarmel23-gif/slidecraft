import type { Slide, SlideElement } from '../model/types';
import { animLayer } from './player';
import { EASE_IN_OUT } from './effects';

/**
 * Pair elements of the incoming slide with elements of the outgoing slide.
 * Same id first, then same name and type (what a duplicated slide keeps), PowerPoint-style.
 * Returns incoming element id → outgoing element.
 */
export function matchElements(from: Slide, to: Slide): Map<string, SlideElement> {
  const out = new Map<string, SlideElement>();
  const used = new Set<string>();
  for (const el of to.elements) {
    const same = from.elements.find((f) => f.id === el.id);
    if (same) {
      out.set(el.id, same);
      used.add(same.id);
    }
  }
  for (const el of to.elements) {
    if (out.has(el.id)) continue;
    const byName = from.elements.find((f) => !used.has(f.id) && f.type === el.type && f.name === el.name);
    if (byName) {
      out.set(el.id, byName);
      used.add(byName.id);
    }
  }
  return out;
}

const node = (root: HTMLElement, id: string) =>
  root.querySelector<HTMLElement>(`:scope > .sc-el[data-id="${CSS.escape(id)}"]`);

/**
 * Morph: matched objects glide from their old position, size, rotation and opacity to the new
 * ones; new objects fade in; old unmatched objects fade out with the old slide.
 */
export function runMorph(opts: {
  outRoot: HTMLElement;
  inRoot: HTMLElement;
  from: Slide;
  to: Slide;
  durationMs: number;
  skip: Set<string>; // incoming elements hidden until their entrance animation
}): Animation[] {
  const { outRoot, inRoot, from, to, durationMs, skip } = opts;
  const pairs = matchElements(from, to);
  const timing: KeyframeAnimationOptions = { duration: durationMs, easing: EASE_IN_OUT };
  const anims: Animation[] = [];

  // Old slide: hide matched objects (their twins move instead) and fade the rest out.
  for (const old of pairs.values()) {
    const n = node(outRoot, old.id);
    if (n) n.style.visibility = 'hidden';
  }
  anims.push(outRoot.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, fill: 'forwards' }));

  // New slide: background fades in over the old one (its base white is lifted meanwhile).
  inRoot.style.background = 'transparent';
  const restore = () => (inRoot.style.background = '');
  anims[0].finished.then(restore, restore);
  for (const bg of inRoot.querySelectorAll<HTMLElement>(':scope > .sc-bg, :scope > .sc-decor')) {
    anims.push(bg.animate([{ opacity: 0 }, { opacity: 1 }], timing));
  }

  for (const el of to.elements) {
    const n = node(inRoot, el.id);
    if (!n) continue;
    const old = pairs.get(el.id);
    if (old) {
      anims.push(
        n.animate(
          [
            { left: `${old.x}px`, top: `${old.y}px`, width: `${old.w}px`, height: `${old.h}px`, transform: `rotate(${old.rotation}deg)`, opacity: old.opacity },
            { left: `${el.x}px`, top: `${el.y}px`, width: `${el.w}px`, height: `${el.h}px`, transform: `rotate(${el.rotation}deg)`, opacity: el.opacity },
          ],
          timing,
        ),
      );
    } else if (!skip.has(el.id)) {
      const layer = animLayer(inRoot, el.id);
      if (layer) anims.push(layer.animate([{ opacity: 0 }, { opacity: 1 }], timing));
    }
  }
  return anims;
}
