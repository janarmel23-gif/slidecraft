import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useEditor } from '../store/editorStore';
import { SlideView } from '../render/SlideView';
import { InteractiveContext } from '../render/widgets';
import { SlidePlayer } from '../animation/player';
import { getTransition } from '../animation/transitions';
import { runMorph } from '../animation/morph';
import { stopPreview } from '../animation/editorPreview';
import { Icon } from '../ui/Icon';
import { isRecording, stopRecording } from './recorder';
import { SubtitleBar, SubtitleMenu, toggleSubtitles, useSubtitles } from './Subtitles';

type Nav = 'forward' | 'back' | 'jump';

/**
 * Full-screen slide show (F5 from the start, Shift+F5 from the current slide).
 * Next: click, Space, →, ↓, PageDown, Enter, N · Back: ←, ↑, PageUp, Backspace, P, right-click
 * Home/End: first/last · B or . black screen · W or , white screen · Esc exits.
 */
export function SlideShow() {
  const deck = useEditor((s) => s.deck)!;
  const from = useEditor((s) => s.presenting?.from ?? 0);
  const mode = useEditor((s) => s.presenting?.mode ?? 'normal');
  const autoplayMs = useEditor((s) => (s.presenting?.mode === 'autoplay' ? s.presenting.autoplayMs ?? 5000 : undefined));
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [countdown, setCountdown] = useState<{ endsAt: number; total: number } | null>(null);
  const [timerMenu, setTimerMenu] = useState(false);
  const [subsMenu, setSubsMenu] = useState(false);
  const subsOn = useSubtitles((s) => s.on);
  const slides = useMemo(() => deck.slides.filter((s) => !s.hidden), [deck.slides]);

  const initial = useMemo(() => {
    const i = deck.slides.slice(from).findIndex((s) => !s.hidden);
    const target = i >= 0 ? deck.slides[from + i] : slides[0];
    return Math.max(0, slides.indexOf(target));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [index, setIndex] = useState(initial);
  // Rehearse timings: milliseconds spent on each slide.
  const spent = useRef<Record<string, number>>({});
  const slideStart = useRef(Date.now());
  useEffect(() => {
    if (mode !== 'rehearse') return;
    slideStart.current = Date.now();
    const id = slides[index]?.id;
    return () => {
      if (id) spent.current[id] = (spent.current[id] ?? 0) + (Date.now() - slideStart.current);
    };
  }, [index, mode, slides]);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [ended, setEnded] = useState(false);
  const [blank, setBlank] = useState<'black' | 'white' | null>(null);
  const [idle, setIdle] = useState(false);
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight });

  const showRef = useRef<HTMLDivElement>(null);
  const curRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<HTMLDivElement>(null);
  const player = useRef<SlidePlayer | null>(null);
  const transition = useRef<Animation[]>([]);
  const nav = useRef<Nav>('jump');
  const runToken = useRef(0);
  const advanceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const slide = slides[index];
  const prevSlide = prevIndex != null ? slides[prevIndex] : undefined;
  const tDef = slide ? getTransition(slide.transition.kind) : undefined;
  const outgoingOnTop = !!tDef?.build(slide?.transition.direction ?? 'right').outgoingOnTop;

  const exit = useCallback(() => {
    const st = useEditor.getState();
    const shown = slides[Math.min(index, slides.length - 1)];
    if (shown) st.setCurrentSlide(shown.id);
    if (isRecording()) void stopRecording(`${deck.title.replace(/[/:*?"<>|]+/g, '') || 'presentation'}.webm`);
    if (mode === 'rehearse') {
      const id = slides[index]?.id;
      if (id) spent.current[id] = (spent.current[id] ?? 0) + (Date.now() - slideStart.current);
      slideStart.current = Date.now();
      useEditor.setState({ rehearsal: Object.fromEntries(Object.entries(spent.current).map(([k, v]) => [k, Math.max(1, Math.round(v / 1000))])) });
    }
    st.stopPresenting();
  }, [slides, index, mode]);

  const goTo = useCallback(
    (i: number, how: Nav) => {
      clearTimeout(advanceTimer.current);
      if (i >= slides.length) {
        if (autoplayMs) i = 0; // autoplay loops
        else return setEnded(true);
      }
      if (i < 0) return;
      transition.current.forEach((a) => a.finish());
      nav.current = how;
      setEnded(false);
      setPrevIndex(how === 'forward' ? index : null);
      setIndex(i);
    },
    [slides.length, index, autoplayMs],
  );

  const scheduleRef = useRef<(token: number) => void>(() => undefined);
  const scheduleAdvance = useCallback(
    (token: number) => {
      const p = player.current;
      if (!p) return;
      if (autoplayMs && p.hasNext) {
        // Autoplay also runs the click animations, one group after another.
        clearTimeout(advanceTimer.current);
        advanceTimer.current = setTimeout(() => {
          if (runToken.current === token) void p.playNext().then(() => runToken.current === token && scheduleRef.current(token));
        }, 700);
        return;
      }
      const after = autoplayMs ?? slide?.advance.afterMs;
      if (after == null || p.hasNext) return;
      clearTimeout(advanceTimer.current);
      advanceTimer.current = setTimeout(() => {
        if (runToken.current === token) goTo(index + 1, 'forward');
      }, after);
    },
    [slide, goTo, index, autoplayMs],
  );
  scheduleRef.current = scheduleAdvance;

  const next = useCallback(() => {
    if (blank) return setBlank(null);
    if (ended) return exit();
    if (transition.current.length) {
      transition.current.forEach((a) => a.finish());
      return;
    }
    const p = player.current;
    if (p?.isPlaying) return p.finishCurrent();
    if (p?.hasNext) {
      clearTimeout(advanceTimer.current);
      const token = runToken.current;
      void p.playNext().then(() => runToken.current === token && scheduleAdvance(token));
      return;
    }
    goTo(index + 1, 'forward');
  }, [blank, ended, exit, goTo, index, scheduleAdvance]);

  const back = useCallback(() => {
    if (blank) return setBlank(null);
    if (ended) return setEnded(false);
    goTo(index - 1, 'back');
  }, [blank, ended, goTo, index]);

  // ---- Run transition + automatic animations whenever the slide changes ----
  useLayoutEffect(() => {
    const root = curRef.current?.querySelector<HTMLElement>('.sc-slide');
    if (!slide || !root) return;
    const token = ++runToken.current;
    const p = new SlidePlayer(root, slide, deck.size).prepare();
    player.current = p;

    if (nav.current === 'back') {
      p.finishAll(); // stepping back shows the slide as it ended
      return;
    }

    const run = async () => {
      const prevLayer = prevRef.current;
      const prevRoot = prevLayer?.querySelector<HTMLElement>('.sc-slide');
      const t = slide.transition;
      if (prevSlide && prevLayer && prevRoot && t.kind !== 'none' && t.durationMs > 0) {
        let anims: Animation[];
        if (t.kind === 'morph') {
          anims = runMorph({ outRoot: prevRoot, inRoot: root, from: prevSlide, to: slide, durationMs: t.durationMs, skip: p.initiallyHidden });
        } else {
          const def = getTransition(t.kind);
          const frames = def.build(t.direction ?? def.directions?.[0] ?? 'right');
          const timing = { duration: t.durationMs, easing: frames.easing };
          anims = [];
          if (frames.incoming) anims.push(curRef.current!.animate(frames.incoming, timing));
          if (frames.outgoing) anims.push(prevLayer.animate(frames.outgoing, { ...timing, fill: 'forwards' }));
        }
        transition.current = anims;
        await Promise.all(anims.map((a) => a.finished.catch(() => undefined)));
        transition.current = [];
        if (runToken.current !== token) return;
      }
      setPrevIndex(null);
      if (p.nextIsAuto) await p.playNext();
      if (runToken.current === token) scheduleAdvance(token);
    };
    void run();
    // Runs once per slide change; other values are read from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // ---- Keyboard, mouse, resize, fullscreen ----
  const api = useRef({ next, back, exit, goTo, setBlank, count: slides.length });
  api.current = { next, back, exit, goTo, setBlank, count: slides.length };

  // ---- Presenter view sync (second window) ----
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(`slidecraft-present-${deck.id}`);
    channel.current = ch;
    ch.onmessage = (e: MessageEvent) => {
      const m = e.data as { type: string; cmd?: string; index?: number };
      if (m.type !== 'cmd') return;
      const a = api.current;
      if (m.cmd === 'next') a.next();
      if (m.cmd === 'prev') a.back();
      if (m.cmd === 'black') a.setBlank((b) => (b ? null : 'black'));
      if (m.cmd === 'end') a.exit();
      if (m.cmd === 'goto' && m.index != null) a.goTo(m.index, 'jump');
      if (m.cmd === 'hello') ch.postMessage({ type: 'state', slideId: slidesRef.current[indexRef.current]?.id, index: indexRef.current, startedAt });
    };
    return () => {
      ch.postMessage({ type: 'ended' });
      ch.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id]);
  const slidesRef = useRef(slides);
  slidesRef.current = slides;
  const indexRef = useRef(index);
  indexRef.current = index;
  useEffect(() => {
    channel.current?.postMessage({ type: 'state', slideId: slides[index]?.id, index, startedAt });
  }, [index, slides, startedAt]);

  // ---- Clock for the elapsed timer and the classroom countdown ----
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const mmss = (ms: number) => {
    const sec = Math.max(0, Math.round(ms / 1000));
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };
  const left = countdown ? countdown.endsAt - now : 0;

  useEffect(() => {
    stopPreview();
    const onKey = (e: KeyboardEvent) => {
      const a = api.current;
      const k = e.key;
      const handled = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n', 'N'].includes(k)) return handled(), a.next();
      if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P'].includes(k)) return handled(), a.back();
      if (k === 'Home') return handled(), a.goTo(0, 'jump');
      if (k === 'End') return handled(), a.goTo(a.count - 1, 'jump');
      if (k === 'Escape') return handled(), a.exit();
      if (k === 'b' || k === 'B' || k === '.') return handled(), a.setBlank((b) => (b === 'black' ? null : 'black'));
      if (k === 'w' || k === 'W' || k === ',') return handled(), a.setBlank((b) => (b === 'white' ? null : 'white'));
      if (k === 'F5') return handled();
      if (k === 't' || k === 'T') return handled(), setTimerMenu((m) => !m);
      if (k === 'c' || k === 'C') return handled(), toggleSubtitles();
    };
    const onResize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    let wasFullscreen = false;
    const onFs = () => {
      if (document.fullscreenElement) wasFullscreen = true;
      else if (wasFullscreen) api.current.exit(); // Esc in fullscreen ends the show
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFs);
    showRef.current?.requestFullscreen?.().catch(() => undefined);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFs);
      clearTimeout(advanceTimer.current);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  // Hide the cursor and controls after a moment without mouse movement.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), 2500);
    };
    wake();
    window.addEventListener('mousemove', wake);
    return () => {
      clearTimeout(t);
      window.removeEventListener('mousemove', wake);
    };
  }, []);

  const scale = Math.min(view.w / deck.size.w, view.h / deck.size.h);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <div
      ref={showRef}
      className={`show ${idle ? 'idle' : ''}`}
      role="application"
      aria-label="Slide show"
      onClick={(e) => {
        const t = e.target as HTMLElement;
        // Links inside text open in a new tab; they don't move the show on.
        if (t.closest('a[href]')) return;
        const linked = t.closest<HTMLElement>('.sc-el[data-link-url], .sc-el[data-link-slide], .sc-el[data-link-nav]');
        if (!linked) return next();
        const { linkUrl, linkSlide, linkNav } = linked.dataset;
        if (linkUrl) window.open(linkUrl, '_blank', 'noopener,noreferrer');
        else if (linkSlide) {
          const to = slides.findIndex((x) => x.id === linkSlide);
          if (to >= 0) goTo(to, 'jump');
        } else if (linkNav === 'next') next();
        else if (linkNav === 'prev') back();
        else if (linkNav === 'first') goTo(0, 'jump');
        else if (linkNav === 'last') goTo(slides.length - 1, 'jump');
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        back();
      }}
      onWheel={(e) => (e.deltaY > 0 ? next() : back())}
    >
      {slide && (
        <div className="show-stage" style={{ width: deck.size.w * scale, height: deck.size.h * scale }}>
          <div className="show-scaler" style={{ width: deck.size.w, height: deck.size.h, transform: `scale(${scale})` }}>
            {prevSlide && (
              <div ref={prevRef} key={`p-${prevSlide.id}`} className="show-layer" style={{ zIndex: outgoingOnTop ? 2 : 1 }}>
                <SlideView deck={deck} slide={prevSlide} />
              </div>
            )}
            <div ref={curRef} key={`c-${slide.id}`} className="show-layer" style={{ zIndex: outgoingOnTop ? 1 : 2 }}>
              <InteractiveContext.Provider value={true}>
                <SlideView deck={deck} slide={slide} />
              </InteractiveContext.Provider>
            </div>
          </div>
        </div>
      )}
      {ended && <div className="show-end">End of slide show · click to exit</div>}
      {blank && <div className={`show-blank ${blank}`} />}
      <SubtitleBar slide={ended ? undefined : slide} next={slides[index + 1]} />
      {subsMenu && <SubtitleMenu onClose={() => setSubsMenu(false)} />}
      {timerMenu && (
        <div className="timer-menu" onClick={stop} onContextMenu={stop}>
          <strong>Countdown</strong>
          {[1, 2, 3, 5, 10, 15].map((m) => (
            <button key={m} onClick={() => { setCountdown({ endsAt: Date.now() + m * 60000, total: m * 60000 }); setTimerMenu(false); }}>{m} min</button>
          ))}
          {countdown && <button onClick={() => { setCountdown(null); setTimerMenu(false); }}>Stop</button>}
        </div>
      )}
      {countdown && (
        <div className={`countdown ${left <= 0 ? 'done' : left < 10000 ? 'soon' : ''}`} onClick={stop}>
          <svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" /><circle className="ring" cx="18" cy="18" r="16" style={{ strokeDashoffset: 100 - (Math.max(0, left) / countdown.total) * 100 }} /></svg>
          <span>{left <= 0 ? 'Time’s up!' : mmss(left)}</span>
        </div>
      )}
      <div className="show-controls" onClick={stop} onContextMenu={stop}>
        <button title="Previous (←)" onClick={back}><Icon name="arrowLeft" size={16} /></button>
        <span>{Math.min(index + 1, slides.length)} / {slides.length}</span>
        <button title="Next (→)" onClick={next}><Icon name="arrowRight" size={16} /></button>
        <span className="show-elapsed" title="Time presenting">⏱ {mmss(now - startedAt)}</span>
        <button title="Countdown timer (T)" onClick={() => setTimerMenu((m) => !m)}>⏲</button>
        <button title="Translated subtitles (C)" className={subsOn ? 'on' : ''} onClick={() => setSubsMenu((m) => !m)}>CC</button>
        {mode === 'record' && isRecording() && <span className="rec-dot" title="Recording">● REC</span>}
        {mode === 'rehearse' && <span className="rec-dot rehearse" title="Rehearsing: time on this slide">⏱ This slide {mmss(now - slideStart.current)}</span>}
        {autoplayMs && <span title="Autoplay">▶ auto</span>}
        <button title="End show (Esc)" onClick={exit}><Icon name="x" size={16} /></button>
      </div>
    </div>
  );
}
