import { useRef, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  horizontalListSortingStrategy,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEditor } from '../../store/editorStore';
import type { Presentation, Slide } from '../../model/types';
import { SlideThumb } from '../../render/SlideView';
import { openContextMenu, useDismiss } from '../../ui/ContextMenu';
import { Icon } from '../../ui/Icon';
import { LayoutThumb } from '../panels/LayoutThumb';

function slideMenu(e: React.MouseEvent, deck: Presentation, slide: Slide) {
  const st = useEditor.getState();
  st.setCurrentSlide(slide.id);
  const section = deck.sections.find((s) => s.id === slide.sectionId);
  openContextMenu(e, [
    { label: 'New slide', shortcut: 'Ctrl+M', onClick: () => st.addSlide(undefined, slide.id) },
    { label: 'Duplicate slide', shortcut: 'Ctrl+Shift+D', onClick: () => st.duplicateSlides([slide.id]) },
    { label: 'Delete slide', onClick: () => st.deleteSlides([slide.id]), disabled: deck.slides.length <= 1, danger: true },
    'separator',
    { label: slide.hidden ? 'Unhide slide' : 'Hide slide', onClick: () => st.toggleSlideHidden(slide.id) },
    { label: 'Add section here', onClick: () => st.addSection(slide.id) },
    ...(section
      ? [{ label: `Remove section "${section.name}"`, onClick: () => st.removeSection(section.id) }]
      : []),
  ]);
}

function SectionLabel({ id, name }: { id: string; name: string }) {
  const [editing, setEditing] = useState(false);
  const renameSection = useEditor((s) => s.renameSection);
  return editing ? (
    <input
      className="section-input"
      defaultValue={name}
      autoFocus
      onBlur={(e) => {
        const v = e.target.value.trim();
        if (v) renameSection(id, v);
        setEditing(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') setEditing(false);
        e.stopPropagation();
      }}
      onPointerDown={(e) => e.stopPropagation()}
    />
  ) : (
    <button
      className="section-label"
      title="Section: double-click to rename"
      onDoubleClick={() => setEditing(true)}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <Icon name="section" size={12} /> {name}
    </button>
  );
}

function SortableSlide({
  deck,
  slide,
  index,
  active,
  width,
  sectionStart,
  onOpen,
}: {
  deck: Presentation;
  slide: Slide;
  index: number;
  active: boolean;
  width: number;
  sectionStart?: { id: string; name: string };
  onOpen?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: slide.id });
  const st = useEditor.getState();
  return (
    <div
      ref={setNodeRef}
      className={`strip-item ${isDragging ? 'dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      {sectionStart && <SectionLabel id={sectionStart.id} name={sectionStart.name} />}
      <div className="strip-row">
        <span className="strip-num">{index + 1}</span>
        <button
          {...attributes}
          {...listeners}
          className={`strip-thumb ${active ? 'active' : ''} ${slide.hidden ? 'is-hidden' : ''}`}
          aria-label={`Slide ${index + 1}${slide.hidden ? ' (hidden)' : ''}`}
          onClick={() => st.setCurrentSlide(slide.id)}
          onDoubleClick={onOpen}
          onContextMenu={(e) => slideMenu(e, deck, slide)}
          onKeyDown={(e) => {
            listeners?.onKeyDown?.(e);
            if (e.key === 'Delete' || e.key === 'Backspace') {
              e.preventDefault();
              e.stopPropagation();
              st.deleteSlides([slide.id]);
            }
          }}
        >
          <SlideThumb deck={deck} slide={slide} width={width} showPrompts />
          {slide.hidden && (
            <span className="hidden-badge" title="Hidden in slide show">
              <Icon name="eyeOff" size={14} />
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

function useSlideDnd() {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    const deck = useEditor.getState().deck;
    if (!deck || !e.over || e.active.id === e.over.id) return;
    const from = deck.slides.findIndex((s) => s.id === e.active.id);
    const to = deck.slides.findIndex((s) => s.id === e.over!.id);
    if (from >= 0 && to >= 0) useEditor.getState().moveSlide(from, to);
  };
  return { sensors, onDragEnd };
}

function sectionStarts(deck: Presentation) {
  const map = new Map<string, { id: string; name: string }>();
  let prev: string | undefined;
  for (const s of deck.slides) {
    if (s.sectionId && s.sectionId !== prev) {
      const sec = deck.sections.find((x) => x.id === s.sectionId);
      if (sec) map.set(s.id, sec);
    }
    prev = s.sectionId;
  }
  return map;
}

export function AddSlideButton({ vertical }: { vertical?: boolean }) {
  const deck = useEditor((s) => s.deck)!;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, ref, () => setOpen(false));
  return (
    <div className="add-slide" ref={ref}>
      <button className={`add-slide-btn ${vertical ? 'tall' : ''}`} title="New slide (Ctrl+M)" onClick={() => setOpen((o) => !o)}>
        <Icon name="plus" size={22} />
      </button>
      {open && (
        <div className="popover layout-popover" role="dialog" aria-label="Choose a layout">
          <div className="popover-title">New slide: choose a layout</div>
          <div className="layout-grid">
            {deck.layouts.map((l) => (
              <button
                key={l.id}
                className="layout-btn"
                onClick={() => {
                  useEditor.getState().addSlide(l.id);
                  setOpen(false);
                }}
              >
                <LayoutThumb deck={deck} layout={l} width={118} />
                <span>{l.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Bottom thumbnail strip (Normal view). Drag to reorder; right-click for slide actions. */
export function SlideStrip() {
  const deck = useEditor((s) => s.deck)!;
  const currentId = useEditor((s) => s.currentSlideId);
  const { sensors, onDragEnd } = useSlideDnd();
  const starts = sectionStarts(deck);
  return (
    <div className="strip" aria-label="Slides">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={deck.slides.map((s) => s.id)} strategy={horizontalListSortingStrategy}>
          {deck.slides.map((s, i) => (
            <SortableSlide key={s.id} deck={deck} slide={s} index={i} active={s.id === currentId} width={128} sectionStart={starts.get(s.id)} />
          ))}
        </SortableContext>
      </DndContext>
      <AddSlideButton />
    </div>
  );
}

/** Slide Sorter view: a grid of large thumbnails. Double-click opens a slide in Normal view. */
export function SlideSorter() {
  const deck = useEditor((s) => s.deck)!;
  const currentId = useEditor((s) => s.currentSlideId);
  const { sensors, onDragEnd } = useSlideDnd();
  const starts = sectionStarts(deck);
  return (
    <div className="sorter">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={deck.slides.map((s) => s.id)} strategy={rectSortingStrategy}>
          {deck.slides.map((s, i) => (
            <SortableSlide
              key={s.id}
              deck={deck}
              slide={s}
              index={i}
              active={s.id === currentId}
              width={240}
              sectionStart={starts.get(s.id)}
              onOpen={() => {
                useEditor.getState().setCurrentSlide(s.id);
                useEditor.getState().setView('normal');
              }}
            />
          ))}
        </SortableContext>
      </DndContext>
      <AddSlideButton vertical />
    </div>
  );
}
