import type { BurstKind } from './effects';

/**
 * Particle bursts (confetti, sparkles, hearts, gold stars, fireworks) that fly out of an
 * element. Particles are temporary DOM nodes inside the slide, animated with the Web
 * Animations API and removed when they finish (or when the player resets).
 */

const PALETTES: Record<BurstKind, string[]> = {
  confetti: ['#f43f5e', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#6366f1', '#d946ef'],
  sparkle: ['#fde047', '#fef9c3', '#ffffff', '#facc15'],
  hearts: ['#f43f5e', '#ec4899', '#fb7185', '#e11d48'],
  stars: ['#facc15', '#fbbf24', '#f59e0b'],
  fireworks: ['#f43f5e', '#facc15', '#22d3ee', '#a78bfa', '#4ade80'],
};
const GLYPH: Partial<Record<BurstKind, string>> = { sparkle: '✦', hearts: '❤', stars: '★' };
const COUNT: Record<BurstKind, number> = { confetti: 70, sparkle: 26, hearts: 22, stars: 22, fireworks: 90 };

export interface BurstHandle {
  animations: Animation[];
  nodes: HTMLElement[];
}

/** Deterministic-enough randomness so tests are stable but bursts still look organic. */
function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function spawnBurst(opts: {
  root: HTMLElement;
  kind: BurstKind;
  center: { x: number; y: number };
  size: { w: number; h: number };
  slide: { w: number; h: number };
  delayMs: number;
  durationMs: number;
}): BurstHandle {
  const { root, kind, center, size, slide, delayMs, durationMs } = opts;
  const rand = rng(Math.floor(center.x * 31 + center.y * 17 + delayMs));
  const palette = PALETTES[kind];
  const scale = Math.min(slide.w / 1920, slide.h / 1080);
  const reach = Math.max(size.w, size.h) * 0.6 + 220 * scale;
  const handle: BurstHandle = { animations: [], nodes: [] };
  const n = COUNT[kind];
  const doc = root.ownerDocument;

  // Fireworks explode from a couple of points above the element.
  const origins =
    kind === 'fireworks'
      ? [
          { x: center.x - size.w * 0.3, y: center.y - size.h * 0.4 },
          { x: center.x + size.w * 0.3, y: center.y - size.h * 0.6 },
          { x: center.x, y: center.y - size.h * 0.2 },
        ]
      : [center];

  for (let i = 0; i < n; i++) {
    const o = origins[i % origins.length];
    const p = doc.createElement('div');
    p.className = `sc-particle sc-particle-${kind}`;
    const color = palette[Math.floor(rand() * palette.length)];
    const glyph = GLYPH[kind];
    const s = (glyph ? 34 + rand() * 30 : 14 + rand() * 14) * scale;
    Object.assign(p.style, {
      position: 'absolute',
      left: `${o.x}px`,
      top: `${o.y}px`,
      width: `${s}px`,
      height: `${glyph ? s : s * 0.55}px`,
      marginLeft: `${-s / 2}px`,
      marginTop: `${-s / 2}px`,
      pointerEvents: 'none',
      zIndex: '50',
      color,
      fontSize: `${s}px`,
      lineHeight: '1',
      textAlign: 'center',
      background: glyph ? 'transparent' : color,
      borderRadius: kind === 'fireworks' ? '50%' : '2px',
      textShadow: kind === 'sparkle' || kind === 'stars' ? `0 0 ${8 * scale}px ${color}` : 'none',
    } satisfies Partial<CSSStyleDeclaration>);
    if (glyph) p.textContent = glyph;
    root.appendChild(p);
    handle.nodes.push(p);

    const angle = kind === 'confetti' ? -Math.PI / 2 + (rand() - 0.5) * Math.PI * 1.4 : rand() * Math.PI * 2;
    const dist = reach * (0.45 + rand() * 0.75) * (kind === 'fireworks' ? 0.7 : 1);
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const fall = kind === 'confetti' ? 260 * scale + rand() * 200 * scale : kind === 'hearts' ? -80 * scale : 60 * scale;
    const spin = (rand() - 0.5) * 900;
    const life = durationMs * (0.7 + rand() * 0.5);

    const frames: Keyframe[] = [
      { offset: 0, opacity: 0, transform: 'translate(0px, 0px) rotate(0deg) scale(0.2)' },
      { offset: 0.02, opacity: 1, transform: 'translate(0px, 0px) rotate(0deg) scale(0.6)' },
      { offset: 0.35, opacity: 1, transform: `translate(${dx}px, ${dy}px) rotate(${spin * 0.4}deg) scale(1)` },
      { offset: 1, opacity: 0, transform: `translate(${dx * 1.15}px, ${dy + fall}px) rotate(${spin}deg) scale(${kind === 'sparkle' ? 0.2 : 0.8})` },
    ];
    const anim = p.animate(frames, {
      duration: life,
      delay: delayMs + (kind === 'fireworks' ? Math.floor(i / (n / 3)) * 180 : 0),
      easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
      fill: 'both',
    });
    const remove = () => p.remove();
    anim.finished.then(remove, remove);
    handle.animations.push(anim);
  }
  return handle;
}
