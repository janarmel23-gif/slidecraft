import { useMemo, useState } from 'react';
import { useEditor } from '../../store/editorStore';
import { duplicateSlide } from '../../model/factories';
import type { Slide } from '../../model/types';
import { generateDeck } from '../../templates/generator';
import { defaultLevel, type TemplateEntry } from '../../templates/gallery';
import { buildDesign } from '../../templates/designs/catalog';
import type { LevelId } from '../../templates/levels';
import { TemplateGallery } from '../../templates/ui/TemplateGallery';
import { GenerateDialog } from '../../templates/ui/TemplateDialogs';
import { SlideThumb } from '../../render/SlideView';
import { Icon } from '../../ui/Icon';

function insertSlides(slides: Slide[]) {
  const st = useEditor.getState();
  if (!st.deck) return;
  const at = st.deck.slides.findIndex((s) => s.id === st.currentSlideId);
  const copies = slides.map(duplicateSlide);
  st.update((d) => {
    d.slides.splice(at + 1, 0, ...copies);
  });
  st.setCurrentSlide(copies[0].id);
}

/** Design tab: browse templates and drop their slides into the current deck. */
export function TemplateSlides() {
  const size = useEditor((s) => s.deck!.size);
  const [picked, setPicked] = useState<(TemplateEntry & { level?: LevelId }) | null>(null);
  const [generating, setGenerating] = useState(false);
  const deck = useMemo(
    () =>
      picked
        ? picked.designId
          ? // Design layouts are fractional, so they are rebuilt at this deck's size.
            buildDesign(picked.designId, picked.styleId, { size, animate: true })
          : generateDeck({ blueprintId: picked.blueprintId, styleId: picked.styleId, size, animate: true, level: picked.level ?? defaultLevel(picked.blueprintId) })
        : null,
    [picked, size],
  );

  return (
    <>
      <div className="row gap">
        <h3 className="grow">Templates</h3>
        <button className="btn small" onClick={() => setGenerating(true)} title="Generate a new deck">
          <Icon name="wand" size={14} /> Generate
        </button>
      </div>
      {picked && deck ? (
        <>
          <button className="btn small ghost" onClick={() => setPicked(null)}>
            <Icon name="arrowLeft" size={14} /> All templates
          </button>
          <p className="muted small">
            {picked.name} · {picked.styleName}. Click a slide to add it after the current slide.
          </p>
          <div className="layout-grid">
            {deck.slides.map((s, i) => (
              <button key={s.id} className="layout-btn" onClick={() => insertSlides([s])} title={`Add slide ${i + 1}`}>
                <SlideThumb deck={deck} slide={s} width={118} />
                <span>Slide {i + 1}</span>
              </button>
            ))}
          </div>
          <button className="btn small block" onClick={() => insertSlides(deck.slides)}>
            Add all {deck.slides.length} slides
          </button>
        </>
      ) : (
        <TemplateGallery compact onPick={(t, level) => setPicked({ ...t, level })} />
      )}
      {generating && <GenerateDialog onClose={() => setGenerating(false)} />}
    </>
  );
}
