import { memo, type ReactNode } from 'react';
import type { Presentation, Slide, SlideElement } from '../model/types';
import { ElementView } from './ElementView';
import { SlideNumberContext } from './objects';
import { backgroundCss, resolveBackground } from './styles';
import { useAssetUrl } from '../storage/assets';

/** The slide's background plus master and layout decorations (not editable on the slide). */
export function SlideBackdrop({ deck, slide }: { deck: Presentation; slide: Slide }) {
  const bg = resolveBackground(deck, slide);
  const imageUrl = useAssetUrl(bg?.kind === 'image' ? bg.src : '');
  const layout = deck.layouts.find((l) => l.id === slide.layoutId);
  const master = deck.masters.find((m) => m.id === layout?.masterId) ?? deck.masters[0];
  // When the Slide Master itself is being edited, its elements are the editable ones.
  const editingMaster = slide.id.startsWith('__master:');
  const decor: SlideElement[] = editingMaster ? [] : [...(master?.elements ?? []), ...(layout?.elements ?? [])];
  return (
    <>
      <div className="sc-bg" style={backgroundCss(bg, imageUrl)} />
      {decor.length > 0 && (
        <div className="sc-decor">
          {decor.map((el) => (
            <ElementView key={el.id} el={el} />
          ))}
        </div>
      )}
    </>
  );
}

/** A static, non-interactive render of a slide at 1:1 slide pixels. */
export const SlideView = memo(function SlideView({
  deck,
  slide,
  showPrompts,
  children,
}: {
  deck: Presentation;
  slide: Slide;
  showPrompts?: boolean;
  children?: ReactNode;
}) {
  const index = deck.slides.findIndex((s) => s.id === slide.id);
  return (
    <SlideNumberContext.Provider value={{ index: Math.max(0, index), total: deck.slides.length }}>
      <div className="sc-slide" style={{ width: deck.size.w, height: deck.size.h }}>
        <SlideBackdrop deck={deck} slide={slide} />
        {slide.elements.map((el) => (
          <ElementView key={el.id} el={el} showPrompts={showPrompts} />
        ))}
        {children}
      </div>
    </SlideNumberContext.Provider>
  );
});

/** A scaled-down slide for thumbnails, strips and the dashboard. */
export function SlideThumb({
  deck,
  slide,
  width,
  showPrompts,
}: {
  deck: Presentation;
  slide: Slide;
  width: number;
  showPrompts?: boolean;
}) {
  const scale = width / deck.size.w;
  return (
    <div className="sc-thumb" style={{ width, height: deck.size.h * scale }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
        <SlideView deck={deck} slide={slide} showPrompts={showPrompts} />
      </div>
    </div>
  );
}
