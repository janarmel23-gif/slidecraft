import { create } from 'zustand';
import { db } from './db';
import { useEditor } from '../store/editorStore';
import type { Presentation } from '../model/types';

export type SaveStatus = 'saved' | 'saving' | 'error';
export const useSaveStatus = create<{ status: SaveStatus }>(() => ({ status: 'saved' }));

export async function saveDeck(deck: Presentation) {
  await db.decks.put({ ...deck, updatedAt: Date.now() });
}

/** Saves the open deck to IndexedDB shortly after each change. Returns an unsubscribe function. */
export function startAutosave(delayMs = 600): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: Presentation | null = null;

  const flush = async () => {
    if (!pending) return;
    const deck = pending;
    pending = null;
    try {
      await saveDeck(deck);
      if (!pending) useSaveStatus.setState({ status: 'saved' });
    } catch (err) {
      console.error('Autosave failed', err);
      useSaveStatus.setState({ status: 'error' });
    }
  };

  const unsub = useEditor.subscribe((s, prev) => {
    if (!s.deck || s.deck === prev.deck || !prev.deck || s.deck.id !== prev.deck.id) return;
    pending = s.deck;
    useSaveStatus.setState({ status: 'saving' });
    clearTimeout(timer);
    timer = setTimeout(flush, delayMs);
  });

  const onUnload = () => void flush();
  window.addEventListener('beforeunload', onUnload);

  return () => {
    unsub();
    window.removeEventListener('beforeunload', onUnload);
    clearTimeout(timer);
    void flush();
  };
}
