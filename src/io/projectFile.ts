import { db, type AssetRecord } from '../storage/db';
import { ASSET_PREFIX } from '../storage/assets';
import { migrate } from '../model/migrations';
import { uid } from '../model/factories';
import type { Presentation } from '../model/types';

/** A portable `.slidecraft.json` file: the deck plus every uploaded image it uses. */
interface ProjectFile {
  format: 'slidecraft';
  deck: Presentation;
  assets: { id: string; name: string; type: string; width?: number; height?: number; dataUrl: string }[];
}

export function collectAssetIds(deck: Presentation): Set<string> {
  const ids = new Set<string>();
  const json = JSON.stringify(deck);
  const re = new RegExp(`"${ASSET_PREFIX}([A-Za-z0-9_-]+)"`, 'g');
  for (const m of json.matchAll(re)) ids.add(m[1]);
  return ids;
}

export const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

export async function exportProjectFile(deck: Presentation): Promise<Blob> {
  const assets: ProjectFile['assets'] = [];
  for (const id of collectAssetIds(deck)) {
    const rec = await db.assets.get(id);
    if (!rec) continue;
    assets.push({
      id,
      name: rec.name,
      type: rec.type,
      width: rec.width,
      height: rec.height,
      dataUrl: await blobToDataUrl(rec.blob),
    });
  }
  const file: ProjectFile = { format: 'slidecraft', deck, assets };
  return new Blob([JSON.stringify(file)], { type: 'application/json' });
}

/** Imports a project file as a new deck (fresh id so it never overwrites an existing one). */
export async function importProjectFile(file: Blob): Promise<Presentation> {
  const parsed = JSON.parse(await file.text()) as Partial<ProjectFile>;
  if (parsed.format !== 'slidecraft' || !parsed.deck) throw new Error('Not a SlideCraft project file');
  const deck = migrate(parsed.deck);
  for (const a of parsed.assets ?? []) {
    const blob = await (await fetch(a.dataUrl)).blob();
    const rec: AssetRecord = { ...a, blob, createdAt: Date.now() };
    delete (rec as Partial<{ dataUrl: string }>).dataUrl;
    await db.assets.put(rec);
  }
  const now = Date.now();
  const imported = { ...deck, id: uid(), createdAt: now, updatedAt: now };
  await db.decks.put(imported);
  return imported;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const safeFilename = (title: string) =>
  title.replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 80) || 'presentation';
