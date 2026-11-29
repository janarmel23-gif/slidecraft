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
      void maybeSnapshot(deck);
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

// ------------------------------------------------------------------ Version history
const SNAPSHOT_EVERY_MS = 10 * 60 * 1000;
const KEEP_VERSIONS = 40;
const lastSnapshot = new Map<string, number>();

/** Save a named snapshot of a deck (Version history), keeping the newest few. */
export async function saveVersion(deck: Presentation, label: string) {
  const { uid } = await import('../model/factories');
  await db.versions.put({ id: uid(), deckId: deck.id, createdAt: Date.now(), label, deck: structuredClone(deck) });
  lastSnapshot.set(deck.id, Date.now());
  const all = await db.versions.where('deckId').equals(deck.id).sortBy('createdAt');
  const extra = all.length - KEEP_VERSIONS;
  if (extra > 0) await db.versions.bulkDelete(all.slice(0, extra).map((v) => v.id));
}

/** Automatic snapshot at most every 10 minutes while someone is editing. */
async function maybeSnapshot(deck: Presentation) {
  const last = lastSnapshot.get(deck.id) ?? 0;
  if (Date.now() - last < SNAPSHOT_EVERY_MS) return;
  if (!last) {
    const newest = (await db.versions.where('deckId').equals(deck.id).reverse().sortBy('createdAt'))[0];
    if (newest && Date.now() - newest.createdAt < SNAPSHOT_EVERY_MS) {
      lastSnapshot.set(deck.id, newest.createdAt);
      return;
    }
  }
  await saveVersion(deck, 'Auto-saved version');
}
