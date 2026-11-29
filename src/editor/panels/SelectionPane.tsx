import { useState } from 'react';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { setViewOption } from '../viewOptions';
import { Icon } from '../../ui/Icon';
import type { SlideElement } from '../../model/types';

const TYPE_ICON: Partial<Record<SlideElement['type'], string>> = {
  text: 'T',
  shape: '◆',
  line: '／',
  image: '🖼',
  video: '🎬',
  audio: '🔊',
  table: '▦',
  chart: '📊',
  icon: '★',
  drawing: '✎',
  widget: '🎲',
  group: '⧉',
};

/**
 * PowerPoint's Selection Pane: every object on the slide, top-most first. Click to select,
 * rename by double-clicking, hide or lock, and move up or down the stack.
 */
export function SelectionPane() {
  const slide = useEditor(getCurrentSlide);
  const selectedIds = useEditor((s) => s.selectedIds);
  const [renaming, setRenaming] = useState<string | null>(null);
  if (!slide) return null;
  const st = useEditor.getState;
  const items = [...slide.elements].reverse(); // the last element is drawn on top
  /** Up or down one place in the stack, using the editor's own layer commands. */
  const move = (id: string, dir: 1 | -1) => {
    st().select([id]);
    st().reorder(dir === 1 ? 'forward' : 'backward');
  };
  const setAll = (hidden: boolean) => st().updateElements(slide.elements.map((e) => e.id), { hidden });

  return (
    <aside className="selection-pane" aria-label="Selection Pane">
      <div className="sp-head">
        <strong>Selection</strong>
        <span className="grow" />
        <button className="icon-btn" title="Close" onClick={() => setViewOption('selectionPane', false)}>
          <Icon name="x" size={16} />
        </button>
      </div>
      <div className="sp-actions">
        <button className="btn small" onClick={() => setAll(false)}>Show all</button>
        <button className="btn small" onClick={() => setAll(true)}>Hide all</button>
      </div>
      {items.length === 0 && <p className="muted small sp-empty">This slide is empty.</p>}
      <ul className="sp-list">
        {items.map((el, n) => {
          const selected = selectedIds.includes(el.id);
          return (
            <li key={el.id} className={`${selected ? 'selected' : ''} ${el.hidden ? 'is-hidden' : ''}`}>
              <button
                className="sp-name"
                title="Click to select · double-click to rename"
                onClick={(e) => {
                  const ids = e.shiftKey || e.ctrlKey || e.metaKey ? (selected ? selectedIds.filter((x) => x !== el.id) : [...selectedIds, el.id]) : [el.id];
                  st().select(ids);
                }}
                onDoubleClick={() => setRenaming(el.id)}
              >
                <span className="sp-type" aria-hidden="true">{TYPE_ICON[el.type] ?? '•'}</span>
                {renaming === el.id ? (
                  <input
                    autoFocus
                    defaultValue={el.name}
                    aria-label="Object name"
                    onClick={(e) => e.stopPropagation()}
                    onBlur={(e) => {
                      const name = e.target.value.trim();
                      if (name && name !== el.name) st().updateElements([el.id], { name });
                      setRenaming(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      if (e.key === 'Escape') setRenaming(null);
                      e.stopPropagation();
                    }}
                  />
                ) : (
                  <span className="sp-label">{el.name}</span>
                )}
              </button>
              <button className="sp-icon" title="Bring forward" disabled={n === 0} onClick={() => move(el.id, 1)}>▲</button>
              <button className="sp-icon" title="Send backward" disabled={n === items.length - 1} onClick={() => move(el.id, -1)}>▼</button>
              <button className="sp-icon" title={el.locked ? 'Unlock' : 'Lock'} aria-pressed={!!el.locked} onClick={() => st().updateElements([el.id], { locked: !el.locked })}>
                <Icon name={el.locked ? 'lock' : 'unlock'} size={14} />
              </button>
              <button className="sp-icon" title={el.hidden ? 'Show' : 'Hide'} aria-pressed={!!el.hidden} onClick={() => st().updateElements([el.id], { hidden: !el.hidden })}>
                <Icon name={el.hidden ? 'eyeOff' : 'eye'} size={14} />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="muted small sp-foot">Hidden objects don’t show in the slide show or exports.</p>
    </aside>
  );
}
