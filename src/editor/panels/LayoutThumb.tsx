import type { Layout, Presentation, Slide, SlideElement } from '../../model/types';
import { SlideThumb } from '../../render/SlideView';

/** Preview of a layout: its placeholders shown with their "Click to add…" prompts. */
export function LayoutThumb({ deck, layout, width }: { deck: Presentation; layout: Layout; width: number }) {
  const fake: Slide = {
    id: `preview-${layout.id}`,
    layoutId: layout.id,
    elements: layout.placeholders as SlideElement[],
    timeline: [],
    notes: '',
    transition: { kind: 'none', durationMs: 0 },
    advance: { onClick: true },
  };
  return <SlideThumb deck={deck} slide={fake} width={width} showPrompts />;
}
