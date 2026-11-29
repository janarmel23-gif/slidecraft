import { create } from 'zustand';
import { produceWithPatches, type Draft } from 'immer';
import { History } from './history';
import {
  cloneElement,
  cloneWithSteps,
  createSlide,
  duplicateSlide,
  uid,
} from '../model/factories';
import type { AnimationStep, Presentation, Slide, SlideElement } from '../model/types';
import { DEFAULT_LAYOUT_ID, TITLE_LAYOUT_ID } from '../model/layouts';

export type ViewMode = 'normal' | 'sorter' | 'outline' | 'master';
export type PresentMode = 'normal' | 'presenter' | 'autoplay' | 'record' | 'rehearse';
export type PanelTab = 'design' | 'elements' | 'text' | 'photos' | 'uploads' | 'draw' | 'classroom' | 'ai' | 'animate';

export interface EditorState {
  deck: Presentation | null;
  currentSlideId: string | null;
  selectedIds: string[];
  editingId: string | null;
  zoom: number;
  fit: boolean;
  view: ViewMode;
  /** Open left-panel tab (null = collapsed). */
  panel: PanelTab | null;
  /** Slide show in progress, starting at this slide index. */
  presenting: { from: number; mode: PresentMode; autoplayMs?: number } | null;
  /** Seconds spent on each slide in the last rehearsal, waiting to be saved as timings. */
  rehearsal: Record<string, number> | null;
  canUndo: boolean;
  canRedo: boolean;

  load(deck: Presentation): void;
  close(): void;
  /** Every change to the deck goes through here so it can be undone. */
  update(recipe: (d: Draft<Presentation>) => void, opts?: { key?: string }): void;
  batch(fn: () => void): void;
  undo(): void;
  redo(): void;

  setZoom(zoom: number, fit?: boolean): void;
  setView(view: ViewMode): void;
  setPanel(panel: PanelTab | null): void;
  /** Start the slide show from the first slide, or from the current one. */
  present(fromCurrent?: boolean, mode?: PresentMode, autoplayMs?: number): void;
  stopPresenting(): void;

  // Slides
  setCurrentSlide(id: string): void;
  addSlide(layoutId?: string, afterId?: string): string;
  duplicateSlides(ids: string[]): void;
  deleteSlides(ids: string[]): void;
  moveSlide(fromIndex: number, toIndex: number): void;
  toggleSlideHidden(id: string): void;
  setSlideLayout(id: string, layoutId: string): void;
  addSection(beforeSlideId: string, name?: string): void;
  renameSection(id: string, name: string): void;
  removeSection(id: string): void;

  // Elements
  select(ids: string[]): void;
  setEditing(id: string | null): void;
  addElement(el: SlideElement): void;
  updateElements(
    ids: string[],
    change: Partial<SlideElement> | ((el: Draft<SlideElement>) => void),
    key?: string,
  ): void;
  deleteSelected(): void;
  /** Swap `ids` for one element, placed where the element with the same id (or the first id) was. One undo step. */
  replaceElements(ids: string[], replacement: SlideElement): void;
  duplicateSelected(): void;
  nudge(dx: number, dy: number): void;
  reorder(dir: 'forward' | 'backward' | 'front' | 'back'): void;
  selectAll(): void;
  copy(): void;
  cut(): void;
  paste(): void;
}

const history = new History();
let clipboard: SlideElement[] = [];
let clipboardSteps: AnimationStep[] = [];

/** Drop animation steps whose element no longer exists (deleted, cut, layout change…). */
function pruneTimelines(d: Draft<Presentation>) {
  for (const slide of d.slides) {
    const ids = new Set(slide.elements.map((e) => e.id));
    if (slide.timeline.some((s) => !ids.has(s.elementId))) {
      slide.timeline = slide.timeline.filter((s) => ids.has(s.elementId));
    }
  }
}
let pasteCount = 0;
let lastSlideId: string | null = null;

// ------------------------------------------------------------------ Slide Master editing
/**
 * In Slide Master view the canvas edits a master or a layout instead of a slide. They are
 * presented to the editor as a "surface": a slide-shaped view whose elements ARE the master's
 * (or layout's) decorations, so every tool works on them unchanged.
 */
export const MASTER_PREFIX = '__master:';
export const LAYOUT_PREFIX = '__layout:';
export const isSurfaceId = (id: string | null | undefined) => !!id && (id.startsWith(MASTER_PREFIX) || id.startsWith(LAYOUT_PREFIX));
const surfaceCache = new WeakMap<object, Slide>();
export function surface(deck: Presentation, id: string): Slide | undefined {
  const isMaster = id.startsWith(MASTER_PREFIX);
  const src = isMaster ? deck.masters.find((m) => m.id === id.slice(MASTER_PREFIX.length)) : deck.layouts.find((l) => l.id === id.slice(LAYOUT_PREFIX.length));
  if (!src) return undefined;
  const hit = surfaceCache.get(src);
  if (hit) return hit;
  const view: Slide = {
    id,
    // A layout surface shows its master underneath; a master surface shows nothing extra.
    layoutId: isMaster ? '__none' : '__master-only',
    elements: src.elements,
    background: src.background,
    timeline: [],
    notes: '',
    transition: { kind: 'none', durationMs: 0 },
    advance: { onClick: true },
  } as Slide;
  surfaceCache.set(src, view);
  return view;
}

export function getCurrentSlide(s: Pick<EditorState, 'deck' | 'currentSlideId'>): Slide | undefined {
  if (s.deck && isSurfaceId(s.currentSlideId)) return surface(s.deck, s.currentSlideId!) ?? s.deck.slides[0];
  return s.deck?.slides.find((sl) => sl.id === s.currentSlideId) ?? s.deck?.slides[0];
}

function slideDraft(d: Draft<Presentation>, id: string | null): Draft<Slide> | undefined {
  if (id && isSurfaceId(id)) {
    const src = id.startsWith(MASTER_PREFIX) ? d.masters.find((m) => m.id === id.slice(MASTER_PREFIX.length)) : d.layouts.find((l) => l.id === id.slice(LAYOUT_PREFIX.length));
    // Masters and layouts have no animation timeline; give tools an empty one to read.
    if (src) return Object.assign(Object.create(null), { get elements() { return src.elements; }, set elements(v) { src.elements = v; }, get background() { return src.background; }, set background(v) { src.background = v as never; }, timeline: [], notes: '' }) as Draft<Slide>;
  }
  return d.slides.find((s) => s.id === id) ?? d.slides[0];
}

export const useEditor = create<EditorState>((set, get) => {
  /** Keep selection and current slide pointing at things that still exist (e.g. after undo). */
  const reconcile = (deck: Presentation) => {
    const { currentSlideId, selectedIds, editingId, deck: prevDeck } = get();
    const prevIndex = prevDeck?.slides.findIndex((s) => s.id === currentSlideId) ?? 0;
    const slide =
      (isSurfaceId(currentSlideId) ? surface(deck, currentSlideId!) : undefined) ??
      deck.slides.find((s) => s.id === currentSlideId) ??
      deck.slides[Math.min(Math.max(prevIndex, 0), deck.slides.length - 1)];
    const ids = new Set(slide?.elements.map((e) => e.id));
    set({
      deck,
      currentSlideId: slide?.id ?? null,
      selectedIds: selectedIds.filter((id) => ids.has(id)),
      editingId: editingId && ids.has(editingId) ? editingId : null,
      canUndo: history.canUndo,
      canRedo: history.canRedo,
    });
  };

  return {
    deck: null,
    currentSlideId: null,
    selectedIds: [],
    editingId: null,
    zoom: 0.5,
    fit: true,
    view: 'normal',
    panel: 'elements',
    presenting: null,
    rehearsal: null,
    canUndo: false,
    canRedo: false,

    load(deck) {
      history.clear();
      set({
        deck,
        currentSlideId: deck.slides[0]?.id ?? null,
        selectedIds: [],
        editingId: null,
        canUndo: false,
        canRedo: false,
        fit: true,
        view: 'normal',
      });
    },
    close() {
      history.clear();
      set({ deck: null, currentSlideId: null, selectedIds: [], editingId: null });
    },

    update(recipe, opts) {
      const deck = get().deck;
      if (!deck) return;
      const [next, patches, inverse] = produceWithPatches(deck, (d) => {
        recipe(d);
        pruneTimelines(d);
      });
      if (patches.length === 0) return;
      history.record({ patches, inverse, key: opts?.key, at: Date.now() });
      reconcile(next);
    },
    batch(fn) {
      history.beginBatch();
      try {
        fn();
      } finally {
        history.endBatch();
        set({ canUndo: history.canUndo, canRedo: history.canRedo });
      }
    },
    undo() {
      const deck = get().deck;
      if (!deck || !history.canUndo) return;
      reconcile(history.undo(deck));
    },
    redo() {
      const deck = get().deck;
      if (!deck || !history.canRedo) return;
      reconcile(history.redo(deck));
    },

    setZoom(zoom, fit = false) {
      set({ zoom: Math.min(4, Math.max(0.1, zoom)), fit });
    },
    setView(view) {
      const { deck, currentSlideId, view: prev } = get();
      if (view === 'master' && deck) {
        lastSlideId = isSurfaceId(currentSlideId) ? lastSlideId : currentSlideId;
        set({ view, currentSlideId: MASTER_PREFIX + deck.masters[0].id, selectedIds: [], editingId: null });
      } else if (prev === 'master') {
        const back = deck?.slides.find((s) => s.id === lastSlideId) ?? deck?.slides[0];
        set({ view, currentSlideId: back?.id ?? null, selectedIds: [], editingId: null });
      } else set({ view });
    },
    setPanel(panel) {
      set({ panel });
    },
    present(fromCurrent = false, mode = 'normal', autoplayMs) {
      const { deck, currentSlideId } = get();
      if (!deck) return;
      const from = fromCurrent
        ? Math.max(0, deck.slides.findIndex((s) => s.id === currentSlideId))
        : 0;
      set({ presenting: { from, mode, ...(autoplayMs ? { autoplayMs } : {}) }, editingId: null });
    },
    stopPresenting() {
      set({ presenting: null });
    },

    // ---------- Slides ----------
    setCurrentSlide(id) {
      set({ currentSlideId: id, selectedIds: [], editingId: null });
    },
    addSlide(layoutId, afterId) {
      const { deck, currentSlideId } = get();
      if (!deck) return '';
      const after = afterId ?? currentSlideId;
      const current = deck.slides.find((s) => s.id === after);
      // Like PowerPoint: a new slide reuses the current layout, except after a title slide.
      const inherited =
        current?.layoutId === TITLE_LAYOUT_ID ? DEFAULT_LAYOUT_ID : current?.layoutId;
      const slide = createSlide(deck, layoutId ?? inherited);
      slide.sectionId = current?.sectionId;
      get().update((d) => {
        const i = d.slides.findIndex((s) => s.id === after);
        d.slides.splice(i + 1, 0, slide);
      });
      set({ currentSlideId: slide.id, selectedIds: [], editingId: null });
      return slide.id;
    },
    duplicateSlides(ids) {
      let lastId: string | null = null;
      get().update((d) => {
        for (const id of ids) {
          const i = d.slides.findIndex((s) => s.id === id);
          if (i < 0) continue;
          const copy = duplicateSlide(d.slides[i] as Slide);
          d.slides.splice(i + 1, 0, copy);
          lastId = copy.id;
        }
      });
      if (lastId) set({ currentSlideId: lastId, selectedIds: [] });
    },
    deleteSlides(ids) {
      const { deck, currentSlideId } = get();
      if (!deck) return;
      const remaining = deck.slides.filter((s) => !ids.includes(s.id));
      if (remaining.length === 0) return; // a deck always keeps one slide
      const curIndex = deck.slides.findIndex((s) => s.id === currentSlideId);
      get().update((d) => {
        d.slides = d.slides.filter((s) => !ids.includes(s.id));
      });
      if (currentSlideId && ids.includes(currentSlideId)) {
        const next = remaining[Math.min(Math.max(curIndex, 0), remaining.length - 1)];
        set({ currentSlideId: next.id, selectedIds: [] });
      }
    },
    moveSlide(from, to) {
      if (from === to) return;
      get().update((d) => {
        const [s] = d.slides.splice(from, 1);
        d.slides.splice(to, 0, s);
        // A slide dropped among another section's slides joins that section.
        if (d.sections.length) s.sectionId = (d.slides[to - 1] ?? d.slides[to + 1])?.sectionId;
      });
    },
    toggleSlideHidden(id) {
      get().update((d) => {
        const s = d.slides.find((x) => x.id === id);
        if (s) s.hidden = !s.hidden;
      });
    },
    setSlideLayout(id, layoutId) {
      get().update((d) => {
        const s = d.slides.find((x) => x.id === id);
        const layout = d.layouts.find((l) => l.id === layoutId);
        if (!s || !layout) return;
        // Keep the text of matching placeholders, drop empty ones, add the new layout's.
        const old = s.elements.filter((e) => e.placeholder);
        const others = s.elements.filter((e) => !e.placeholder);
        const used = new Set<string>();
        const placed = layout.placeholders.map((p) => {
          const fresh = cloneElement(p as SlideElement);
          const match = old.find((o) => o.placeholder === p.placeholder && !used.has(o.id));
          if (match && match.type === 'text' && fresh.type === 'text') {
            used.add(match.id);
            fresh.html = match.html;
          }
          return fresh;
        });
        const leftovers = old.filter(
          (o) => !used.has(o.id) && o.type === 'text' && o.html.replace(/<[^>]+>/g, '').trim(),
        );
        s.layoutId = layoutId;
        s.elements = [...placed, ...leftovers, ...others] as Draft<SlideElement>[];
      });
    },
    addSection(beforeSlideId, name) {
      get().update((d) => {
        const id = uid();
        d.sections.push({ id, name: name ?? `Section ${d.sections.length + 1}` });
        const start = d.slides.findIndex((s) => s.id === beforeSlideId);
        const prevSection = d.slides[start]?.sectionId;
        // The new section takes this slide and every following slide of the same section.
        for (let i = start; i < d.slides.length; i++) {
          if (i > start && d.slides[i].sectionId !== prevSection) break;
          d.slides[i].sectionId = id;
        }
        // Slides before the first section get an implicit "Default Section".
        if (start > 0 && !d.slides[0].sectionId) {
          const defId = uid();
          d.sections.unshift({ id: defId, name: 'Default Section' });
          for (let i = 0; i < start && !d.slides[i].sectionId; i++) d.slides[i].sectionId = defId;
        }
      });
    },
    renameSection(id, name) {
      get().update((d) => {
        const sec = d.sections.find((s) => s.id === id);
        if (sec) sec.name = name;
      });
    },
    removeSection(id) {
      get().update((d) => {
        const idx = d.sections.findIndex((s) => s.id === id);
        if (idx < 0) return;
        const fallback = d.sections[idx - 1]?.id;
        d.sections.splice(idx, 1);
        for (const s of d.slides) if (s.sectionId === id) s.sectionId = fallback;
        if (d.sections.length === 0) for (const s of d.slides) delete s.sectionId;
      });
    },

    // ---------- Elements ----------
    select(ids) {
      const { editingId } = get();
      set({ selectedIds: ids, editingId: editingId && ids.includes(editingId) ? editingId : null });
    },
    setEditing(id) {
      set({ editingId: id, selectedIds: id ? [id] : get().selectedIds });
    },
    addElement(el) {
      const { currentSlideId } = get();
      get().update((d) => {
        const slide = slideDraft(d, currentSlideId);
        if (!slide) return;
        // New objects never land exactly on top of each other: cascade them down-right.
        const step = Math.round(d.size.w / 64);
        let n = 0;
        while (n < 12 && slide.elements.some((e) => Math.abs(e.x - (el.x + n * step)) < 2 && Math.abs(e.y - (el.y + n * step)) < 2)) n++;
        const placed = n ? { ...el, x: Math.min(el.x + n * step, d.size.w - el.w), y: Math.min(el.y + n * step, d.size.h - el.h) } : el;
        slide.elements.push(placed as Draft<SlideElement>);
      });
      set({ selectedIds: [el.id], editingId: null });
    },
    updateElements(ids, change, key) {
      const { currentSlideId } = get();
      get().update(
        (d) => {
          const slide = slideDraft(d, currentSlideId);
          if (!slide) return;
          for (const el of slide.elements) {
            if (!ids.includes(el.id)) continue;
            if (typeof change === 'function') change(el);
            else Object.assign(el, change);
          }
        },
        { key },
      );
    },
    replaceElements(ids, replacement) {
      const { currentSlideId } = get();
      get().update((d) => {
        const slide = slideDraft(d, currentSlideId);
        if (!slide) return;
        const keep = slide.elements.findIndex((e) => e.id === replacement.id);
        const at = keep >= 0 ? keep : slide.elements.findIndex((e) => ids.includes(e.id));
        const before = slide.elements.slice(0, Math.max(0, at)).filter((e) => !ids.includes(e.id)).length;
        slide.elements = slide.elements.filter((e) => !ids.includes(e.id) && e.id !== replacement.id);
        slide.elements.splice(before, 0, replacement as Draft<SlideElement>);
        // Animations of removed elements go too; the replacement keeps its own (same id).
        if (slide.timeline.length) slide.timeline = slide.timeline.filter((t) => t.elementId === replacement.id || !ids.includes(t.elementId));
      });
      set({ selectedIds: [replacement.id], editingId: null });
    },
    deleteSelected() {
      const { selectedIds, currentSlideId } = get();
      if (!selectedIds.length) return;
      get().update((d) => {
        const slide = slideDraft(d, currentSlideId);
        if (slide) slide.elements = slide.elements.filter((e) => !selectedIds.includes(e.id) || e.locked);
      });
      set({ selectedIds: [], editingId: null });
    },
    duplicateSelected() {
      const s = get();
      const slide = getCurrentSlide(s);
      if (!slide || !s.selectedIds.length) return;
      const { elements: copies, steps } = cloneWithSteps(
        slide.elements.filter((e) => s.selectedIds.includes(e.id)),
        slide.timeline,
        40,
      );
      copies.forEach((c) => (c.locked = false));
      get().update((d) => {
        const target = slideDraft(d, s.currentSlideId);
        target?.elements.push(...(copies as Draft<SlideElement>[]));
        target?.timeline.push(...steps);
      });
      set({ selectedIds: copies.map((c) => c.id) });
    },
    nudge(dx, dy) {
      const { selectedIds } = get();
      get().updateElements(
        selectedIds,
        (el) => {
          if (el.locked) return;
          el.x += dx;
          el.y += dy;
        },
        'nudge',
      );
    },
    reorder(dir) {
      const { selectedIds, currentSlideId } = get();
      if (!selectedIds.length) return;
      get().update((d) => {
        const slide = slideDraft(d, currentSlideId);
        if (!slide) return;
        const els = slide.elements;
        const isSel = (e: { id: string }) => selectedIds.includes(e.id);
        if (dir === 'front') slide.elements = [...els.filter((e) => !isSel(e)), ...els.filter(isSel)];
        else if (dir === 'back') slide.elements = [...els.filter(isSel), ...els.filter((e) => !isSel(e))];
        else if (dir === 'forward') {
          for (let i = els.length - 2; i >= 0; i--)
            if (isSel(els[i]) && !isSel(els[i + 1])) [els[i], els[i + 1]] = [els[i + 1], els[i]];
        } else {
          for (let i = 1; i < els.length; i++)
            if (isSel(els[i]) && !isSel(els[i - 1])) [els[i], els[i - 1]] = [els[i - 1], els[i]];
        }
      });
    },
    selectAll() {
      const slide = getCurrentSlide(get());
      if (slide) set({ selectedIds: slide.elements.filter((e) => !e.locked && !e.hidden).map((e) => e.id) });
    },
    copy() {
      const s = get();
      const slide = getCurrentSlide(s);
      if (!slide) return;
      clipboard = structuredClone(slide.elements.filter((e) => s.selectedIds.includes(e.id)));
      clipboardSteps = structuredClone(slide.timeline.filter((st) => s.selectedIds.includes(st.elementId)));
      pasteCount = 0;
    },
    cut() {
      get().copy();
      get().deleteSelected();
    },
    paste() {
      if (!clipboard.length) return;
      pasteCount += 1;
      const { elements: copies, steps } = cloneWithSteps(clipboard, clipboardSteps, 30 * pasteCount);
      copies.forEach((c) => (c.locked = false));
      const { currentSlideId } = get();
      get().update((d) => {
        const target = slideDraft(d, currentSlideId);
        target?.elements.push(...(copies as Draft<SlideElement>[]));
        target?.timeline.push(...steps);
      });
      set({ selectedIds: copies.map((c) => c.id), editingId: null });
    },
  };
});

export const hasClipboard = () => clipboard.length > 0;
