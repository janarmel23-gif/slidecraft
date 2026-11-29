import { useRef, useState } from 'react';
import { useEditor } from '../store/editorStore';
import { openPresenterWindow } from '../app/router';
import { startRecording } from './recorder';
import { useDismiss } from '../ui/ContextMenu';
import { Icon } from '../ui/Icon';
import { showNotice } from '../io/pptx/browser';
import { Modal } from '../ui/Modal';

/** Present button with modes: full screen, presenter view, autoplay, present and record. */
export function PresentMenu() {
  const [open, setOpen] = useState(false);
  const [autoplay, setAutoplay] = useState(5);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, ref, () => setOpen(false));
  const st = () => useEditor.getState();

  const presenter = () => {
    setOpen(false);
    const deck = st().deck;
    if (!deck) return;
    const win = openPresenterWindow(deck.id);
    if (!win) showNotice('Allow pop-ups to open presenter view', ['Your browser blocked the second window. Allow pop-ups for this site, then try again.'], 'info');
    st().present(true, 'presenter');
  };
  const record = async () => {
    setOpen(false);
    const ok = await startRecording(true);
    if (!ok) return showNotice('Recording did not start', ['Choose this tab (or a screen) in the sharing prompt, and allow the microphone if you want your voice.'], 'info');
    st().present(true, 'record');
  };

  return (
    <div className="present-split" ref={ref}>
      <button className="btn present" title="Present from the beginning (F5)" onClick={() => st().present(false)}>
        <Icon name="play" size={14} /> Present
      </button>
      <button className="btn present caret" title="All present modes" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="chevronDown" size={14} />
      </button>
      {open && (
        <div className="dropdown present-menu" role="menu">
          <button role="menuitem" onClick={() => { setOpen(false); st().present(false); }}>
            <span className="pm-icon" aria-hidden="true">⛶</span>
            <span>
              <strong>Full screen</strong>
              <span className="muted small">Present in full screen (F5 · Shift+F5 from this slide)</span>
            </span>
          </button>
          <button role="menuitem" onClick={presenter}>
            <span className="pm-icon" aria-hidden="true">🧑‍🏫</span>
            <span>
              <strong>Presenter view</strong>
              <span className="muted small">See notes, the next slide and a timer in a second window</span>
            </span>
          </button>
          <div className="pm-row" role="menuitem">
            <span className="pm-icon" aria-hidden="true">⏯</span>
            <span className="grow">
              <strong>Autoplay</strong>
              <span className="muted small">Plays every slide and loops</span>
            </span>
            <select className="tb-select" value={autoplay} onChange={(e) => setAutoplay(Number(e.target.value))} aria-label="Seconds per slide">
              {[3, 5, 8, 10, 15, 30].map((s) => (
                <option key={s} value={s}>{s}s</option>
              ))}
            </select>
            <button className="btn small primary" onClick={() => { setOpen(false); st().present(false, 'autoplay', autoplay * 1000); }}>
              Start
            </button>
          </div>
          <button role="menuitem" onClick={() => void record()}>
            <span className="pm-icon" aria-hidden="true">🎥</span>
            <span>
              <strong>Present and record</strong>
              <span className="muted small">Record this tab and your voice; saves a video when you finish</span>
            </span>
          </button>
          <button role="menuitem" onClick={() => { setOpen(false); st().present(false, 'rehearse'); }}>
            <span className="pm-icon" aria-hidden="true">⏱️</span>
            <span>
              <strong>Rehearse timings</strong>
              <span className="muted small">Practise the talk; save how long each slide takes as auto-advance</span>
            </span>
          </button>
          <div className="pm-tip muted small">In the show: T = countdown timer · B = black screen · Esc = end</div>
        </div>
      )}
    </div>
  );
}

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** After a rehearsal: keep the timings as auto-advance, or discard them. */
export function RehearsalDialog() {
  const rehearsal = useEditor((s) => s.rehearsal);
  const deck = useEditor((s) => s.deck);
  if (!rehearsal || !deck) return null;
  const rows = deck.slides.map((sl, i) => ({ n: i + 1, id: sl.id, sec: rehearsal[sl.id] })).filter((r) => r.sec != null);
  const total = rows.reduce((a, r) => a + r.sec!, 0);
  const close = () => useEditor.setState({ rehearsal: null });
  const save = () => {
    useEditor.getState().update((d) => {
      for (const s of d.slides) if (rehearsal[s.id] != null) s.advance = { onClick: true, afterMs: rehearsal[s.id] * 1000 };
    });
    close();
    showNotice('Timings saved', ['Slides now advance on their own in the slide show (a click still advances early). Change it per slide in Animate → Transitions.']);
  };
  return (
    <Modal title="Keep the new slide timings?" onClose={close}>
      <div className="rehearsal">
        <p>The total time for the slide show was <strong>{mmss(total)}</strong>.</p>
        <div className="rehearsal-list">
          {rows.map((r) => (
            <span key={r.id}>Slide {r.n}<strong>{mmss(r.sec!)}</strong></span>
          ))}
        </div>
        <div className="row gap">
          <span className="grow" />
          <button className="btn" onClick={close}>No, discard</button>
          <button className="btn primary" onClick={save}>Yes, save timings</button>
        </div>
      </div>
    </Modal>
  );
}
