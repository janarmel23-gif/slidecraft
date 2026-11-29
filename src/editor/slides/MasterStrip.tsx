import { LAYOUT_PREFIX, MASTER_PREFIX, surface, useEditor } from '../../store/editorStore';
import { SlideThumb } from '../../render/SlideView';

/** Slide Master view: banner + strip of the master and its layouts. */
export function MasterBanner() {
  return (
    <div className="master-banner" role="status">
      <strong>Slide Master</strong>
      <span>Logos, footers, page numbers and backgrounds you add here appear on every slide that uses it. Use Design → Background to change the master background.</span>
      <button className="btn small primary" onClick={() => useEditor.getState().setView('normal')}>Close Master view</button>
    </div>
  );
}

export function MasterStrip() {
  const deck = useEditor((s) => s.deck)!;
  const current = useEditor((s) => s.currentSlideId);
  const items = [
    ...deck.masters.map((m) => ({ id: MASTER_PREFIX + m.id, label: `${m.name || 'Slide Master'}` })),
    ...deck.layouts.map((l) => ({ id: LAYOUT_PREFIX + l.id, label: l.name })),
  ];
  return (
    <div className="strip master-strip" aria-label="Slide Master and layouts">
      {items.map((it, i) => {
        const s = surface(deck, it.id);
        if (!s) return null;
        return (
          <button
            key={it.id}
            className={`strip-item master-item ${current === it.id ? 'active' : ''} ${i === 0 ? 'is-master' : ''}`}
            onClick={() => useEditor.getState().setCurrentSlide(it.id)}
            title={i === 0 ? 'Slide Master: affects every slide' : `Layout: affects slides that use “${it.label}”`}
          >
            <SlideThumb deck={deck} slide={s} width={i === 0 ? 168 : 128} />
            <span className="small">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}
