import { create } from 'zustand';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { db } from '../../storage/db';
import { ASSET_PREFIX, isAssetSrc, saveImageAsset } from '../../storage/assets';
import type { AssetRecord } from '../../storage/db';
import { hasWebGPU } from '../local/engine';

/** Progress of the background remover, shown in the editor. */
export interface BgState {
  /** "Removing backgrounds 2 of 5…", or null when idle. */
  status: string | null;
  /** 0–100 while the model downloads the first time; null otherwise. */
  download: number | null;
  error: string;
}
export const useBgRemoval = create<BgState>(() => ({ status: null, download: null, error: '' }));

export const BG_MODEL_SIZE = '≈44–88 MB';

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (b: Blob) => void; reject: (e: Error) => void }>();
let loadWaiters: { resolve: () => void; reject: (e: Error) => void }[] = [];
let ready = false;

function getWorker(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (ev: MessageEvent) => {
    const m = ev.data as { type: string; id?: number; blob?: Blob; message?: string; progress?: number };
    if (m.type === 'progress') useBgRemoval.setState({ download: Math.round(m.progress ?? 0) });
    else if (m.type === 'ready') {
      ready = true;
      useBgRemoval.setState({ download: null });
      loadWaiters.forEach((x) => x.resolve());
      loadWaiters = [];
    } else if (m.type === 'done') {
      pending.get(m.id!)?.resolve(m.blob!);
      pending.delete(m.id!);
    } else if (m.type === 'error') {
      const err = new Error(m.message || 'Background removal failed.');
      if (m.id != null && pending.has(m.id)) {
        pending.get(m.id)!.reject(err);
        pending.delete(m.id);
      } else {
        useBgRemoval.setState({ download: null });
        loadWaiters.forEach((x) => x.reject(err));
        loadWaiters = [];
      }
    }
  };
  w.onerror = (e) => {
    const err = new Error(e.message || 'The background remover could not start.');
    loadWaiters.forEach((x) => x.reject(err));
    loadWaiters = [];
    pending.forEach((p) => p.reject(err));
    pending.clear();
    worker = null;
    ready = false;
  };
  worker = w;
  return w;
}

function loadModel(): Promise<void> {
  if (ready) return Promise.resolve();
  const w = getWorker();
  const p = new Promise<void>((resolve, reject) => loadWaiters.push({ resolve, reject }));
  if (loadWaiters.length === 1) {
    useBgRemoval.setState({ download: 0 });
    w.postMessage({ type: 'load', gpu: hasWebGPU() });
  }
  return p;
}

/** Remove the background from one picture. Returns a PNG with a transparent background. */
export async function removeBackground(blob: Blob): Promise<Blob> {
  await loadModel();
  const id = nextId++;
  const out = new Promise<Blob>((resolve, reject) => pending.set(id, { resolve, reject }));
  getWorker().postMessage({ type: 'remove', id, blob });
  return out;
}

async function blobOf(src: string): Promise<{ blob: Blob; name: string } | null> {
  if (isAssetSrc(src)) {
    const rec = await db.assets.get(src.slice(ASSET_PREFIX.length));
    return rec ? { blob: rec.blob, name: rec.name } : null;
  }
  try {
    const res = await fetch(src);
    return res.ok ? { blob: await res.blob(), name: 'image' } : null;
  } catch {
    return null;
  }
}

const noBgName = (name: string) => `${name.replace(/\.[a-z0-9]+$/i, '')} (no background).png`;

/**
 * Remove backgrounds from many pictures, one after another. Each result is saved as a new upload
 * (the originals stay). Failures are counted, not thrown, so one bad file doesn't stop the batch.
 */
export async function removeBackgrounds(
  items: { src: string; name?: string }[],
): Promise<{ results: (AssetRecord | null)[]; failed: number }> {
  const results: (AssetRecord | null)[] = [];
  let failed = 0;
  useBgRemoval.setState({ error: '' });
  try {
    for (let i = 0; i < items.length; i++) {
      useBgRemoval.setState({ status: items.length > 1 ? `Removing backgrounds ${i + 1} of ${items.length}…` : 'Removing background…' });
      try {
        const src = await blobOf(items[i].src);
        if (!src) throw new Error('Picture not found.');
        const out = await removeBackground(src.blob);
        results.push(await saveImageAsset(out, noBgName(items[i].name ?? src.name)));
      } catch (e) {
        failed++;
        results.push(null);
        useBgRemoval.setState({ error: e instanceof Error ? e.message : String(e) });
      }
    }
  } finally {
    useBgRemoval.setState({ status: null, download: null });
  }
  return { results, failed };
}

/** Remove the background of every selected picture on the slide (one undo step). */
export async function removeSelectedBackgrounds() {
  const st = useEditor.getState();
  const slide = getCurrentSlide(st);
  const images = (slide?.elements ?? []).filter((e) => st.selectedIds.includes(e.id) && e.type === 'image' && e.src);
  if (!images.length) return;
  const { results } = await removeBackgrounds(images.map((e) => ({ src: (e as { src: string }).src, name: e.name })));
  const changes = new Map<string, string>();
  images.forEach((e, i) => results[i] && changes.set(e.id, `${ASSET_PREFIX}${results[i]!.id}`));
  if (!changes.size) return;
  useEditor.getState().updateElements([...changes.keys()], (el) => {
    if (el.type === 'image') el.src = changes.get(el.id)!;
  });
}
