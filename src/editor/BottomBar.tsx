import { useEditor } from '../store/editorStore';
import { Icon } from '../ui/Icon';
import { CommentsButton } from './comments/Comments';

export function BottomBar({ notesOpen, onToggleNotes }: { notesOpen: boolean; onToggleNotes: () => void }) {
  const zoom = useEditor((s) => s.zoom);
  const fit = useEditor((s) => s.fit);
  const view = useEditor((s) => s.view);
  const count = useEditor((s) => s.deck?.slides.length ?? 0);
  const index = useEditor((s) => s.deck?.slides.findIndex((x) => x.id === s.currentSlideId) ?? 0);
  const { setZoom, setView } = useEditor.getState();
  const pct = Math.round(zoom * 100);

  return (
    <footer className="bottombar">
      <button className={`bb-btn ${notesOpen ? 'active' : ''}`} onClick={onToggleNotes} aria-pressed={notesOpen}>
        <Icon name="notes" size={16} /> Notes
      </button>
      <CommentsButton />
      <span className="muted small">
        Slide {index + 1} of {count}
      </span>
      <div className="tb-spacer" />
      <button className="bb-icon wide" title="Slide show from current slide (Shift+F5)" onClick={() => useEditor.getState().present(true)}>
        <Icon name="present" size={16} />
      </button>
      <div className="view-switch" role="group" aria-label="View">
        <button className={view === 'normal' ? 'active' : ''} title="Normal view" aria-label="Normal view" onClick={() => setView('normal')}>
          <Icon name="layout" size={16} />
        </button>
        <button className={view === 'sorter' ? 'active' : ''} title="Slide sorter" aria-label="Slide sorter" onClick={() => setView('sorter')}>
          <Icon name="grid" size={16} />
        </button>
        <button className={view === 'outline' ? 'active' : ''} title="Outline view: edit all slide text" aria-label="Outline view" onClick={() => setView('outline')}>
          <Icon name="rows" size={16} />
        </button>
        <button className={view === 'master' ? 'active' : ''} title="Slide Master: logos, footers and backgrounds for every slide" aria-label="Slide Master" onClick={() => setView('master')}>
          <Icon name="template" size={16} />
        </button>
      </div>
      {(view === 'normal' || view === 'master') && (
        <div className="zoom-ctl">
          <button className="bb-icon" title="Zoom out (Ctrl+-)" onClick={() => setZoom(zoom / 1.2)}>
            <Icon name="minus" size={14} />
          </button>
          <input
            type="range"
            min={10}
            max={400}
            value={pct}
            aria-label="Zoom"
            onChange={(e) => setZoom(Number(e.target.value) / 100)}
          />
          <button className="bb-icon" title="Zoom in (Ctrl+=)" onClick={() => setZoom(zoom * 1.2)}>
            <Icon name="plus" size={14} />
          </button>
          <span className="zoom-pct">{pct}%</span>
          <button className={`bb-btn ${fit ? 'active' : ''}`} title="Fit slide to window (Ctrl+0)" onClick={() => setZoom(zoom, true)}>
            <Icon name="fit" size={16} /> Fit
          </button>
        </div>
      )}
    </footer>
  );
}
