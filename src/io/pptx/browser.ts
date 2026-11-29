import { create } from 'zustand';
import { db } from '../../storage/db';
import { ASSET_PREFIX, isAssetSrc } from '../../storage/assets';
import { downloadBlob, importProjectFile, safeFilename } from '../projectFile';
import type { Presentation } from '../../model/types';

/** A message shown at the top of the editor after an import or export (with any caveats). */
export interface Notice {
  title: string;
  warnings: string[];
  tone: 'info' | 'success';
  link?: { href: string; label: string };
}
export const useNotice = create<Notice | null>(() => null);
export const showNotice = (title: string, warnings: string[] = [], tone: Notice['tone'] = 'success', link?: Notice['link']) =>
  useNotice.setState({ title, warnings, tone, link }, true);
export const clearNotice = () => useNotice.setState(null, true);

async function loadImage(src: string): Promise<Blob | null> {
  if (isAssetSrc(src)) return (await db.assets.get(src.slice(ASSET_PREFIX.length)))?.blob ?? null;
  try {
    const res = await fetch(src);
    return res.ok ? await res.blob() : null;
  } catch {
    return null;
  }
}

/** Import a .pptx or .slidecraft.json file into the browser library. Returns the new deck. */
export async function importFile(file: File): Promise<Presentation> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.ppt')) {
    throw new Error('Old .ppt files are not supported. In PowerPoint use File → Save As → PowerPoint Presentation (.pptx), then upload that.');
  }
  if (name.endsWith('.json')) {
    const deck = await importProjectFile(file);
    showNotice(`Opened “${deck.title}”`);
    return deck;
  }
  const { importPptx } = await import('./importPptx');
  const title = file.name.replace(/\.(pptx|potx|ppsx)$/i, '');
  const { deck, warnings } = await importPptx(file, { title });
  await db.decks.put(deck);
  showNotice(`Imported “${title}” · ${deck.slides.length} slide${deck.slides.length === 1 ? '' : 's'}`, warnings, warnings.length ? 'info' : 'success');
  return deck;
}

export async function downloadPptx(deck: Presentation): Promise<string[]> {
  const { exportPptx } = await import('./exportPptx');
  const { blob, warnings } = await exportPptx(deck, { loadImage });
  downloadBlob(blob, `${safeFilename(deck.title)}.pptx`);
  return warnings;
}

export const ACCEPT_UPLOADS = '.pptx,.potx,.ppsx,.json,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/json';
