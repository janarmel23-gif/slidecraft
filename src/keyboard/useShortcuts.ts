import { useEffect } from 'react';
import { openInsert } from '../editor/tools/InsertMenu';
import { getCurrentSlide, useEditor } from '../store/editorStore';
import { addImageFiles } from '../editor/imageImport';
import { openTool, useTools } from '../editor/tools/Tools';

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
};

/**
 * PowerPoint-style keyboard shortcuts for the editor:
 * Ctrl+Z/Y undo/redo · Ctrl+C/X/V clipboard · Ctrl+D duplicate · Ctrl+Shift+D duplicate slide ·
 * Ctrl+M new slide · Del delete · arrows nudge (Shift = 10px) · Ctrl+A select all ·
 * Ctrl+]/[ forward/backward (Shift = front/back) · Enter edit text · Esc deselect ·
 * PageUp/PageDown change slide · Ctrl+= / Ctrl+- / Ctrl+0 zoom.
 */
export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useEditor.getState();
      if (!st.deck || st.presenting) return; // the slide show handles its own keys
      if (e.key === 'F5') {
        // F5: slide show from the beginning · Shift+F5: from the current slide
        e.preventDefault();
        st.present(e.shiftKey);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && (key === 'f' || key === 'h') && !st.editingId) {
        e.preventDefault();
        return openTool('find');
      }
      if (mod && key === 'p') {
        e.preventDefault();
        return useTools.setState({ printing: true });
      }
      if (e.key === 'Escape' && useTools.getState().painter) useTools.setState({ painter: null });

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !e.altKey) {
        e.preventDefault();
        openInsert('link');
        return;
      }

      if (isTyping(e.target)) {
        // Inside the text editor TipTap handles its own undo and formatting keys.
        if (e.key === 'Escape' && st.editingId) {
          e.preventDefault();
          st.setEditing(null);
          (e.target as HTMLElement).blur();
        }
        return;
      }

      const slide = getCurrentSlide(st);
      const slideIdx = st.deck.slides.findIndex((s) => s.id === slide?.id);
      const handled = () => e.preventDefault();

      if (mod && key === 'z' && !e.shiftKey) return handled(), st.undo();
      if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) return handled(), st.redo();
      if (mod && key === 'c') return st.selectedIds.length ? (handled(), st.copy()) : undefined;
      if (mod && key === 'x') return st.selectedIds.length ? (handled(), st.cut()) : undefined;
      if (mod && key === 'a') return handled(), st.selectAll();
      if (mod && key === 'm') return handled(), void st.addSlide();
      if (mod && key === 'd') {
        handled();
        if (e.shiftKey || !st.selectedIds.length) return slide && st.duplicateSlides([slide.id]);
        return st.duplicateSelected();
      }
      if (mod && (e.key === ']' || e.code === 'BracketRight'))
        return handled(), st.reorder(e.shiftKey ? 'front' : 'forward');
      if (mod && (e.key === '[' || e.code === 'BracketLeft'))
        return handled(), st.reorder(e.shiftKey ? 'back' : 'backward');
      if (mod && (e.key === '=' || e.key === '+')) return handled(), st.setZoom(st.zoom * 1.2);
      if (mod && e.key === '-') return handled(), st.setZoom(st.zoom / 1.2);
      if (mod && e.key === '0') return handled(), st.setZoom(st.zoom, true);

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (st.selectedIds.length) return handled(), st.deleteSelected();
        return;
      }
      if (e.key === 'Escape') return st.select([]);
      if (e.key === 'Enter' && st.selectedIds.length === 1) {
        const el = slide?.elements.find((x) => x.id === st.selectedIds[0]);
        if (el && (el.type === 'text' || (el.type === 'shape' && el.style)) && !el.locked)
          return handled(), st.setEditing(el.id);
      }
      if (e.key === 'PageDown' || (!st.selectedIds.length && (e.key === 'ArrowDown' || e.key === 'ArrowRight'))) {
        const next = st.deck.slides[slideIdx + 1];
        if (next) st.setCurrentSlide(next.id);
        return handled();
      }
      if (e.key === 'PageUp' || (!st.selectedIds.length && (e.key === 'ArrowUp' || e.key === 'ArrowLeft'))) {
        const prev = st.deck.slides[slideIdx - 1];
        if (prev) st.setCurrentSlide(prev.id);
        return handled();
      }
      const step = e.shiftKey ? 10 : 1;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      if (moves[e.key] && st.selectedIds.length) return handled(), st.nudge(...moves[e.key]);
    };

    // Paste uses the paste event so images copied from other apps can be read.
    const onPaste = (e: ClipboardEvent) => {
      if (isTyping(e.target) || !useEditor.getState().deck) return;
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
      e.preventDefault();
      if (files.length) void addImageFiles(files);
      else useEditor.getState().paste();
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', onPaste);
    };
  }, []);
}
