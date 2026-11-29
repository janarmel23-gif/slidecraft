import { create } from 'zustand';

/**
 * PowerPoint's View-tab switches (gridlines, guides, Selection Pane) and Review → Spelling.
 * Kept in this browser so they stay as the user left them.
 */
export interface ViewOptions {
  gridlines: boolean;
  /** Snap moved and resized objects to the grid (only while gridlines show). */
  snapToGrid: boolean;
  guides: boolean;
  selectionPane: boolean;
  spellcheck: boolean;
}

const KEY = 'slidecraft.viewOptions';
const DEFAULTS: ViewOptions = { gridlines: false, snapToGrid: true, guides: false, selectionPane: false, spellcheck: true };

function load(): ViewOptions {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ViewOptions>) };
  } catch {
    return DEFAULTS;
  }
}

export const useViewOptions = create<ViewOptions>(() => load());

export function setViewOption<K extends keyof ViewOptions>(key: K, value: ViewOptions[K]) {
  useViewOptions.setState({ [key]: value } as Pick<ViewOptions, K>);
  try {
    localStorage.setItem(KEY, JSON.stringify(useViewOptions.getState()));
  } catch {
    /* private mode */
  }
}

export const toggleViewOption = (key: keyof ViewOptions) => setViewOption(key, !useViewOptions.getState()[key]);

/** Grid spacing in slide pixels: 1/32 of the slide width (60 px on a 1920 px slide). */
export const gridSize = (slideWidth: number) => Math.max(8, Math.round(slideWidth / 32));
