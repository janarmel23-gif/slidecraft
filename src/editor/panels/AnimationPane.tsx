import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { clickNumbers } from '../../animation/schedule';
import { getEffect, TYPE_LABELS } from '../../animation/effects';
import { moveStep, removeStep, updateSteps } from '../../store/animationActions';
import { previewSteps } from '../../animation/editorPreview';
import type { AnimationStep, SlideElement } from '../../model/types';
import { Icon } from '../../ui/Icon';

/** PowerPoint's Animation Pane: the slide's ordered steps, drag to reorder. */
export function AnimationPane() {
  const slide = useEditor(getCurrentSlide);
  const selectedIds = useEditor((s) => s.selectedIds);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  if (!slide) return null;
  const numbers = clickNumbers(slide.timeline);

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = slide.timeline.findIndex((s) => s.id === e.active.id);
    const to = slide.timeline.findIndex((s) => s.id === e.over!.id);
    if (from >= 0 && to >= 0) moveStep(from, to);
  };

  return (
    <section className="anim-pane">
      <h3 className="anim-title">
        Animation pane <span className="muted">· {slide.timeline.length} step{slide.timeline.length === 1 ? '' : 's'}</span>
      </h3>
      {slide.timeline.length === 0 ? (
        <p className="muted small">No animations on this slide yet. Pick an effect above.</p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={slide.timeline.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            <ol className="pane-list">
              {slide.timeline.map((step) => (
                <PaneRow
                  key={step.id}
                  step={step}
                  number={numbers.get(step.id) ?? 0}
                  element={slide.elements.find((e) => e.id === step.elementId)}
                  selected={selectedIds.includes(step.elementId)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}
      <p className="muted small">
        Number = click that plays it (0 = plays automatically). Drag rows to reorder.
      </p>
    </section>
  );
}

function PaneRow({ step, number, element, selected }: { step: AnimationStep; number: number; element?: SlideElement; selected: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: step.id });
  const def = getEffect(step.effect);
  return (
    <li
      ref={setNodeRef}
      className={`pane-row ${selected ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onClick={() => useEditor.getState().select([step.elementId])}
    >
      <span className="pane-drag" {...attributes} {...listeners} title="Drag to reorder" aria-label="Drag to reorder">
        <Icon name="drag" size={14} />
      </span>
      <span className="pane-num" title={number === 0 ? 'Plays automatically' : `Click ${number}`}>{number}</span>
      <span className={`pane-type fx-${step.type}`} title={TYPE_LABELS[step.type]} />
      <span className="pane-text">
        <span className="pane-el">{element?.name ?? 'Element'}</span>
        <span className="pane-fx">{def?.label ?? step.effect}</span>
      </span>
      <select
        className="pane-trigger"
        value={step.trigger}
        title="Start"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => updateSteps([step.id], { trigger: e.target.value as AnimationStep['trigger'] })}
      >
        <option value="onClick">On click</option>
        <option value="withPrev">With prev</option>
        <option value="afterPrev">After prev</option>
      </select>
      <button className="icon-btn tiny" title="Play" onClick={(e) => { e.stopPropagation(); previewSteps([step]); }}>
        <Icon name="play" size={12} />
      </button>
      <button className="icon-btn tiny danger" title="Remove" onClick={(e) => { e.stopPropagation(); removeStep(step.id); }}>
        <Icon name="x" size={14} />
      </button>
    </li>
  );
}
