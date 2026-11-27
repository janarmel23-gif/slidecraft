import { applyPatches, enablePatches, type Patch } from 'immer';

enablePatches();

export interface HistoryEntry {
  patches: Patch[];
  inverse: Patch[];
  /** Edits with the same key within MERGE_WINDOW_MS merge into one undo step (e.g. dragging a slider). */
  key?: string;
  at: number;
}

export const MERGE_WINDOW_MS = 1000;

/** Undo/redo stack built on Immer patches, so each step stores only what changed. */
export class History {
  past: HistoryEntry[] = [];
  future: HistoryEntry[] = [];
  private batch: HistoryEntry | null = null;
  private batchDepth = 0;

  constructor(private limit = 300) {}

  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }

  record(entry: HistoryEntry) {
    if (entry.patches.length === 0) return;
    if (this.batchDepth > 0) {
      if (!this.batch) this.batch = { ...entry, key: undefined };
      else this.mergeInto(this.batch, entry);
      return;
    }
    const last = this.past[this.past.length - 1];
    if (entry.key && last && last.key === entry.key && entry.at - last.at < MERGE_WINDOW_MS) {
      this.mergeInto(last, entry);
    } else {
      this.past.push(entry);
      if (this.past.length > this.limit) this.past.shift();
    }
    this.future = [];
  }

  /** Group every edit made until endBatch() into a single undo step. */
  beginBatch() {
    this.batchDepth += 1;
  }
  endBatch() {
    this.batchDepth = Math.max(0, this.batchDepth - 1);
    if (this.batchDepth === 0 && this.batch) {
      const b = this.batch;
      this.batch = null;
      this.record(b);
    }
  }

  undo<T>(state: T): T {
    const entry = this.past.pop();
    if (!entry) return state;
    this.future.push(entry);
    return applyPatches(state as object, entry.inverse) as T;
  }

  redo<T>(state: T): T {
    const entry = this.future.pop();
    if (!entry) return state;
    this.past.push(entry);
    return applyPatches(state as object, entry.patches) as T;
  }

  clear() {
    this.past = [];
    this.future = [];
    this.batch = null;
    this.batchDepth = 0;
  }

  private mergeInto(target: HistoryEntry, next: HistoryEntry) {
    target.patches = [...target.patches, ...next.patches];
    target.inverse = [...next.inverse, ...target.inverse];
    target.at = next.at;
  }
}
