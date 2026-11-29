import { useRef, useState } from 'react';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import {
  EFFECTS,
  effectsOfType,
  writingEffects,
  getEffect,
  TYPE_LABELS,
  type EffectDef,
} from '../../animation/effects';
import { TRANSITIONS, getTransition, type TransitionDef } from '../../animation/transitions';
import {
  animatePage,
  clearSlideAnimations,
  copyTransitionToAll,
  removeElementEffect,
  removeStep,
  setAdvance,
  setElementEffect,
  setTransition,
  updateSteps,
} from '../../store/animationActions';
import { previewSlide, previewSteps, stopPreview, usePreview } from '../../animation/editorPreview';
import type { AnimationStep, AnimationType, Direction } from '../../model/types';
import { Icon, type IconName } from '../../ui/Icon';
import { AnimationPane } from './AnimationPane';
import { spawnBurst } from '../../animation/particles';

const TYPES: AnimationType[] = ['entrance', 'emphasis', 'exit', 'motionPath'];
const DIR_ICON: Record<Direction, IconName> = { left: 'arrowRight', right: 'arrowLeft', up: 'arrowDown', down: 'arrowUp' };
const DIR_ICON_TO: Record<Direction, IconName> = { left: 'arrowLeft', right: 'arrowRight', up: 'arrowUp', down: 'arrowDown' };

/** Canva-style Animate panel: element animations, page animations, transitions, Animation Pane. */
export function AnimatePanel() {
  const slide = useEditor(getCurrentSlide);
  const selectedIds = useEditor((s) => s.selectedIds);
  const playing = usePreview((s) => s.playing);
  if (!slide) return null;
  const selected = slide.elements.filter((e) => selectedIds.includes(e.id));

  return (
    <div className="animate-panel">
      <div className="row gap">
        <button
          className="btn primary small grow"
          disabled={!slide.timeline.length && !playing}
          onClick={() => (playing ? stopPreview() : previewSlide())}
        >
          <Icon name={playing ? 'stop' : 'play'} size={14} /> {playing ? 'Stop' : 'Preview slide'}
        </button>
        <button className="btn small" title="Slide show from this slide (Shift+F5)" onClick={() => useEditor.getState().present(true)}>
          <Icon name="present" size={16} />
        </button>
      </div>

      {selected.length > 0 ? (
        <ElementAnimations ids={selected.map((e) => e.id)} label={selected.length === 1 ? selected[0].name : `${selected.length} elements`} timeline={slide.timeline} />
      ) : (
        <>
          <PageAnimations hasAnimations={slide.timeline.length > 0} />
          <TransitionSection />
        </>
      )}

      <AnimationPane />
    </div>
  );
}

// ---------------------------------------------------------------- Tiles
const demoCtx = (def: EffectDef) => ({
  w: 44,
  h: 30,
  slideW: 110,
  slideH: 70,
  rotation: 0,
  direction: def.defaultDirection ?? ('left' as Direction),
  distance: def.type === 'motionPath' ? 36 : 40,
  textLength: 10,
});

/** A tile whose little card plays the effect while hovered. */
function EffectTile({ def, active, onPick }: { def: EffectDef; active: boolean; onPick: () => void }) {
  const demo = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLSpanElement>(null);
  const anim = useRef<Animation | null>(null);
  const bursts = useRef<{ timer?: ReturnType<typeof setInterval>; nodes: HTMLElement[] }>({ nodes: [] });
  const writing = useRef<{ timer?: ReturnType<typeof setInterval>; cleanup?: () => void; anims: Animation[] }>({ anims: [] });
  const start = () => {
    if (!demo.current?.animate) return;
    const duration = Math.min(def.durationMs, 1600);
    if (def.custom) {
      // Writing effects run their real per-letter / stroke animation on the tile, on a loop.
      const play = () => {
        writing.current.anims.forEach((a) => a.cancel());
        writing.current.cleanup?.();
        const run = def.custom!({ layer: demo.current!, ctx: demoCtx(def), delay: 0, duration });
        writing.current.anims = run?.animations ?? [];
        writing.current.cleanup = run?.cleanup;
      };
      play();
      writing.current.timer = setInterval(play, duration + 900);
      return;
    }
    const { keyframes, easing } = def.build(demoCtx(def));
    anim.current = demo.current.animate(keyframes, { duration, easing, iterations: Infinity, endDelay: 500, fill: 'both' });
    if (def.burst && stage.current) {
      const fire = () => {
        const r = stage.current!;
        const b = spawnBurst({ root: r, kind: def.burst!, center: { x: r.clientWidth / 2, y: r.clientHeight / 2 }, size: { w: 44, h: 30 }, slide: { w: 300, h: 170 }, delayMs: 0, durationMs: 1100 });
        bursts.current.nodes.push(...b.nodes);
      };
      fire();
      bursts.current.timer = setInterval(fire, duration + 500);
    }
  };
  const stop = () => {
    anim.current?.cancel();
    anim.current = null;
    clearInterval(bursts.current.timer);
    bursts.current.nodes.forEach((n) => n.remove());
    bursts.current = { nodes: [] };
    clearInterval(writing.current.timer);
    writing.current.anims.forEach((a) => a.cancel());
    writing.current.cleanup?.();
    writing.current = { anims: [] };
  };
  const demoContent =
    def.id === 'drawIn' ? (
      <svg viewBox="0 0 100 100" width="34" height="34" overflow="visible">
        <path d="M50 4L62 38H97L69 59L80 94L50 72L20 94L31 59L3 38H38Z" fill="#8b5cf6" stroke="#4c1d95" strokeWidth="5" strokeLinejoin="round" />
      </svg>
    ) : def.group === 'writing' ? (
      <span className="sc-text">Write it</span>
    ) : (
      'Aa'
    );
  return (
    <button
      className={`fx-tile ${active ? 'active' : ''} fx-${def.type}`}
      onMouseEnter={start}
      onMouseLeave={stop}
      onFocus={start}
      onBlur={stop}
      onClick={onPick}
      aria-pressed={active}
    >
      <span ref={stage} className={`fx-stage ${def.type === 'motionPath' ? 'motion' : ''}`}>
        <span ref={demo} className={`fx-demo ${def.group === 'writing' ? 'writing' : ''}`}>
          {demoContent}
        </span>
        {def.wow && <span className="fx-wow" title="Wow effect">✨</span>}
      </span>
      <span className="fx-label">{def.label}</span>
    </button>
  );
}

function NoneTile({ active, onPick }: { active: boolean; onPick: () => void }) {
  return (
    <button className={`fx-tile ${active ? 'active' : ''}`} onClick={onPick} aria-pressed={active}>
      <span className="fx-stage">
        <Icon name="x" size={20} />
      </span>
      <span className="fx-label">None</span>
    </button>
  );
}

// ---------------------------------------------------------------- Element animations
type Tab = AnimationType | 'writing';
const isWriting = (s: AnimationStep) => getEffect(s.effect)?.group === 'writing';

function ElementAnimations({ ids, label, timeline }: { ids: string[]; label: string; timeline: AnimationStep[] }) {
  const [type, setType] = useState<Tab>('entrance');
  const mine = timeline.filter((s) => ids.includes(s.elementId));
  const steps = type === 'writing' ? mine.filter(isWriting) : mine.filter((s) => s.type === type && !isWriting(s));
  const current = steps[0];
  const counts: Record<string, boolean> = Object.fromEntries(TYPES.map((t) => [t, mine.some((s) => s.type === t && !isWriting(s))]));
  counts.writing = mine.some(isWriting);
  const options = type === 'writing' ? writingEffects() : effectsOfType(type);
  const clear = () => (type === 'writing' ? steps.forEach((s) => removeStep(s.id)) : removeElementEffect(ids, type));

  const pick = (def: EffectDef) => {
    setElementEffect(ids, def.id);
    // Show it right away, like Canva.
    const slide = getCurrentSlide(useEditor.getState());
    const fresh = slide?.timeline.filter((s) => ids.includes(s.elementId) && s.type === def.type) ?? [];
    previewSteps(fresh);
  };

  return (
    <section>
      <h3 className="anim-title">
        <Icon name="sparkle" size={14} /> Animate <span className="muted">· {label}</span>
      </h3>
      <div className="seg" role="tablist" aria-label="Animation type">
        {TYPES.map((t) => (
          <button key={t} role="tab" aria-selected={type === t} className={type === t ? 'active' : ''} onClick={() => setType(t)}>
            {TYPE_LABELS[t]}
            {counts[t] && <span className={`dot fx-${t}`} />}
          </button>
        ))}
        <button role="tab" aria-selected={type === 'writing'} className={type === 'writing' ? 'active' : ''} onClick={() => setType('writing')} title="Handwriting, typewriter, highlighter, draw">
          ✍️ Write
          {counts.writing && <span className="dot fx-entrance" />}
        </button>
      </div>
      <div className="fx-grid">
        <NoneTile active={!current} onPick={clear} />
        {options.map((def) => (
          <EffectTile key={def.id} def={def} active={current?.effect === def.id} onPick={() => pick(def)} />
        ))}
      </div>
      {current && <StepOptions steps={steps} />}
    </section>
  );
}

function StepOptions({ steps }: { steps: AnimationStep[] }) {
  const s = steps[0];
  const def = getEffect(s.effect);
  const ids = steps.map((x) => x.id);
  const upd = (patch: Partial<AnimationStep>, key?: string) => updateSteps(ids, patch, key);
  const isExit = s.type === 'exit' || s.type === 'motionPath';

  return (
    <div className="anim-options">
      {def?.directions && (
        <div className="opt-row">
          <span className="opt-label">{isExit ? 'Direction' : 'From'}</span>
          <div className="dir-pad">
            {def.directions.map((d) => (
              <button
                key={d}
                className={`tb-btn ${s.direction === d ? 'active' : ''}`}
                title={`${isExit ? 'Towards' : 'From'} ${d}`}
                onClick={() => {
                  upd({ direction: d });
                  previewSteps(steps.map((x) => ({ ...x, direction: d })));
                }}
              >
                <Icon name={isExit ? DIR_ICON_TO[d] : DIR_ICON[d]} size={16} />
              </button>
            ))}
          </div>
        </div>
      )}
      <label className="opt-row">
        <span className="opt-label">Start</span>
        <select className="tb-select" value={s.trigger} onChange={(e) => upd({ trigger: e.target.value as AnimationStep['trigger'] })}>
          <option value="afterPrev">After previous (auto)</option>
          <option value="withPrev">With previous</option>
          <option value="onClick">On click</option>
        </select>
      </label>
      <label className="opt-row">
        <span className="opt-label">Speed</span>
        <input type="range" min={200} max={5000} step={100} value={s.durationMs} onChange={(e) => upd({ durationMs: Number(e.target.value) }, 'anim-duration')} />
        <span className="tb-num">{(s.durationMs / 1000).toFixed(1)}s</span>
      </label>
      <label className="opt-row">
        <span className="opt-label">Delay</span>
        <input type="range" min={0} max={5000} step={100} value={s.delayMs} onChange={(e) => upd({ delayMs: Number(e.target.value) }, 'anim-delay')} />
        <span className="tb-num">{(s.delayMs / 1000).toFixed(1)}s</span>
      </label>
      {s.type === 'motionPath' && (
        <label className="opt-row">
          <span className="opt-label">Distance</span>
          <input type="range" min={50} max={1600} step={10} value={s.distance ?? 400} onChange={(e) => upd({ distance: Number(e.target.value) }, 'anim-distance')} />
          <span className="tb-num">{s.distance ?? 400}</span>
        </label>
      )}
      <button className="btn small block" onClick={() => previewSteps(steps)}>
        <Icon name="play" size={12} /> Play this animation
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Page animations
function PageAnimations({ hasAnimations }: { hasAnimations: boolean }) {
  const pick = (def: EffectDef) => {
    animatePage(def.id);
    previewSlide();
  };
  return (
    <section>
      <h3 className="anim-title">
        <Icon name="sparkle" size={14} /> Animate page
      </h3>
      <p className="muted small">Every element enters with this style when the slide opens. Select an element to animate it on its own.</p>
      <div className="fx-grid">
        {EFFECTS.filter((e) => e.type === 'entrance').map((def) => (
          <EffectTile key={def.id} def={def} active={false} onPick={() => pick(def)} />
        ))}
      </div>
      {hasAnimations && (
        <button className="btn small ghost block danger-text" onClick={clearSlideAnimations}>
          Remove all animations on this slide
        </button>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Transitions
function TransitionTile({ def, active, onPick }: { def: TransitionDef; active: boolean; onPick: () => void }) {
  const a = useRef<HTMLSpanElement>(null);
  const b = useRef<HTMLSpanElement>(null);
  const anims = useRef<Animation[]>([]);
  const frames = def.build(def.directions?.[0] ?? 'right');
  const start = () => {
    const opts: KeyframeAnimationOptions = { duration: Math.max(400, def.durationMs), easing: frames.easing, iterations: Infinity, endDelay: 600, fill: 'both' };
    if (frames.incoming && b.current?.animate) anims.current.push(b.current.animate(frames.incoming, opts));
    if (frames.outgoing && a.current?.animate) anims.current.push(a.current.animate(frames.outgoing, opts));
  };
  const stop = () => {
    anims.current.forEach((x) => x.cancel());
    anims.current = [];
  };
  return (
    <button className={`fx-tile ${active ? 'active' : ''}`} onMouseEnter={start} onMouseLeave={stop} onFocus={start} onBlur={stop} onClick={onPick} aria-pressed={active}>
      <span className="tr-stage">
        {def.kind === 'none' ? (
          <Icon name="x" size={20} />
        ) : (
          <>
            <span ref={a} className="tr-slide tr-a" style={{ zIndex: frames.outgoingOnTop ? 2 : 1 }}>A</span>
            <span ref={b} className="tr-slide tr-b" style={{ zIndex: frames.outgoingOnTop ? 1 : 2 }}>B</span>
          </>
        )}
      </span>
      <span className="fx-label">{def.label}</span>
    </button>
  );
}

function TransitionSection() {
  const slide = useEditor(getCurrentSlide)!;
  const index = useEditor((s) => s.deck?.slides.findIndex((x) => x.id === s.currentSlideId) ?? 0);
  const t = slide.transition;
  const def = getTransition(t.kind);
  const after = slide.advance.afterMs;
  return (
    <section>
      <h3 className="anim-title">
        <Icon name="present" size={14} /> Transition into slide {index + 1}
      </h3>
      <div className="fx-grid">
        {TRANSITIONS.map((d) => (
          <TransitionTile key={d.kind} def={d} active={t.kind === d.kind} onPick={() => setTransition({ kind: d.kind })} />
        ))}
      </div>
      {t.kind !== 'none' && (
        <div className="anim-options">
          {def.directions && (
            <div className="opt-row">
              <span className="opt-label">From</span>
              <div className="dir-pad">
                {def.directions.map((d) => (
                  <button key={d} className={`tb-btn ${t.direction === d ? 'active' : ''}`} title={`From ${d}`} onClick={() => setTransition({ direction: d })}>
                    <Icon name={DIR_ICON[d]} size={16} />
                  </button>
                ))}
              </div>
            </div>
          )}
          <label className="opt-row">
            <span className="opt-label">Duration</span>
            <input type="range" min={200} max={3000} step={100} value={t.durationMs} onChange={(e) => setTransition({ durationMs: Number(e.target.value) }, false, 'tr-duration')} />
            <span className="tb-num">{(t.durationMs / 1000).toFixed(1)}s</span>
          </label>
          {t.kind === 'morph' && (
            <p className="muted small">Morph glides objects that appear on both slides (same name). Tip: duplicate a slide, move or resize things, then choose Morph.</p>
          )}
        </div>
      )}
      <div className="anim-options">
        <label className="opt-row">
          <span className="opt-label">Advance</span>
          <select
            className="tb-select"
            value={after == null ? 'click' : 'auto'}
            onChange={(e) => setAdvance(e.target.value === 'click' ? undefined : (after ?? 5000))}
          >
            <option value="click">On click</option>
            <option value="auto">Automatically after…</option>
          </select>
        </label>
        {after != null && (
          <label className="opt-row">
            <span className="opt-label">After</span>
            <input type="range" min={1000} max={30000} step={500} value={after} onChange={(e) => setAdvance(Number(e.target.value), false, 'advance')} />
            <span className="tb-num">{(after / 1000).toFixed(1)}s</span>
          </label>
        )}
        <button className="btn small block" onClick={copyTransitionToAll}>
          Apply transition to all slides
        </button>
      </div>
    </section>
  );
}
