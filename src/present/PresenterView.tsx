import { useEffect, useRef, useState } from 'react';
import { db } from '../storage/db';
import { migrate } from '../model/migrations';
import type { Presentation } from '../model/types';
import { SlideThumb } from '../render/SlideView';

/**
 * Presenter view: opens in a second window and follows the slide show in the main window
 * (same browser, via BroadcastChannel). Shows the current and next slide, speaker notes,
 * an elapsed timer and the clock, with controls that drive the show.
 */
export function PresenterView({ deckId }: { deckId: string }) {
  const [deck, setDeck] = useState<Presentation | null>(null);
  const [slideId, setSlideId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [ended, setEnded] = useState(false);
  const [notesSize, setNotesSize] = useState(22);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    document.title = 'Presenter view · SlideCraft';
    void db.decks.get(deckId).then((d) => d && setDeck(migrate(d)));
    const ch = new BroadcastChannel(`slidecraft-present-${deckId}`);
    channel.current = ch;
    ch.onmessage = (e: MessageEvent) => {
      const m = e.data as { type: string; slideId?: string; startedAt?: number };
      if (m.type === 'state') {
        setEnded(false);
        if (m.slideId) setSlideId(m.slideId);
        if (m.startedAt) setStartedAt(m.startedAt);
      }
      if (m.type === 'ended') setEnded(true);
    };
    ch.postMessage({ type: 'cmd', cmd: 'hello' });
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => {
      clearInterval(t);
      ch.close();
    };
  }, [deckId]);

  const send = (cmd: string) => channel.current?.postMessage({ type: 'cmd', cmd });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); send('next'); }
      if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); send('prev'); }
      if (e.key === 'b' || e.key === 'B') send('black');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!deck) return <div className="center-msg">Loading presenter view…</div>;
  const visible = deck.slides.filter((s) => !s.hidden);
  const i = Math.max(0, visible.findIndex((s) => s.id === slideId));
  const current = visible[i];
  const next = visible[i + 1];
  const elapsed = Math.max(0, Math.round((now - startedAt) / 1000));
  const clock = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="presenter">
      <header className="presenter-bar">
        <strong>{deck.title}</strong>
        <span className="presenter-timer" title="Time presenting">
          ⏱ {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}
        </span>
        <button className="btn small" onClick={() => setStartedAt(Date.now())}>Reset timer</button>
        <span className="grow" />
        <span className="muted">🕒 {clock}</span>
        <span className="presenter-count">
          Slide {i + 1} / {visible.length}
        </span>
      </header>
      {ended && <div className="presenter-ended">The slide show has ended. Start it again from the editor.</div>}
      <div className="presenter-main">
        <section className="presenter-current">
          <div className="presenter-label">Current slide</div>
          {current && <SlideThumb deck={deck} slide={current} width={760} />}
          <div className="presenter-controls">
            <button className="btn" onClick={() => send('prev')}>◀ Previous</button>
            <button className="btn primary big" onClick={() => send('next')}>Next ▶</button>
            <button className="btn" onClick={() => send('black')}>Black screen</button>
            <button className="btn ghost" onClick={() => send('end')}>End show</button>
          </div>
        </section>
        <aside className="presenter-side">
          <div className="presenter-label">Next</div>
          {next ? <SlideThumb deck={deck} slide={next} width={380} /> : <div className="presenter-last">End of presentation</div>}
          <div className="presenter-label row">
            Notes
            <span className="grow" />
            <button className="icon-btn tiny" title="Smaller" onClick={() => setNotesSize((n) => Math.max(14, n - 2))}>A−</button>
            <button className="icon-btn tiny" title="Bigger" onClick={() => setNotesSize((n) => Math.min(44, n + 2))}>A+</button>
          </div>
          <div className="presenter-notes" style={{ fontSize: notesSize }}>
            {current?.notes.trim() ? current.notes : <span className="muted">No notes for this slide.</span>}
          </div>
        </aside>
      </div>
    </div>
  );
}
