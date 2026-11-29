import type { Ctx, Page } from './builder';
import type { FormatGroup } from './formats';

/** An original design template for one format (social post, flyer, doc, board, site…). */
export interface DesignTemplate {
  id: string;
  name: string;
  group: FormatGroup;
  /** Format id from formats.ts (sets the page size). */
  format: string;
  description: string;
  /** Extra search words. */
  tags?: string;
  /** The two styles the gallery shows it in (any style works). */
  styles: [string, string];
  /** Video templates get entrance animations, transitions and auto-advance timings. */
  video?: boolean;
  build: (ctx: Ctx) => Page[];
}
