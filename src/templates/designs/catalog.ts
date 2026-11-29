import { createPresentation } from '../../model/factories';
import type { Presentation, Size } from '../../model/types';
import { addMotion } from '../generator';
import { getStyle } from '../styles';
import { makeCtx } from './builder';
import { getFormat } from './formats';
import type { DesignTemplate } from './types';
import { SOCIAL } from './social';
import { VIDEO } from './video';
import { PRINT } from './print';
import { DOCS } from './docs';
import { BOARDS } from './board';
import { WEB } from './web';
import { PHOTO, PRESENTATION } from './photo';

export const DESIGNS: DesignTemplate[] = [...PRESENTATION, ...SOCIAL, ...VIDEO, ...PRINT, ...DOCS, ...BOARDS, ...WEB, ...PHOTO];

export const getDesign = (id: string) => DESIGNS.find((d) => d.id === id) ?? DESIGNS[0];

/**
 * Build a design template into an editable file. Pure: no storage side effects.
 * `size` overrides the format size (e.g. to insert pages into an open deck): layouts are fractional.
 */
export function buildDesign(id: string, styleId: string, o: { size?: Size; animate?: boolean } = {}): Presentation {
  const t = getDesign(id);
  const style = getStyle(styleId);
  const fmt = getFormat(t.format);
  const size = o.size ?? { w: fmt.w, h: fmt.h };
  const deck = createPresentation({ title: t.name, size, theme: style.theme });
  deck.masters[0].background = style.contentBg;
  deck.slides = t.build(makeCtx(size.w, size.h, style)).map((p) => p.build());
  if (t.video || o.animate) deck.slides.forEach((s, i) => addMotion(s, style, i === 0));
  return deck;
}
