import { create } from 'zustand';
import { dropToken, getAccessToken } from './google';
import {
  downloadFile,
  ensureFolder,
  fileExists,
  listFiles,
  PPTX_MIME,
  PROJECT_MIME,
  SLIDES_MIME,
  uploadFile,
  type DriveDeps,
  type DriveFile,
} from './drive';
import { useEditor } from '../store/editorStore';
import { exportProjectFile, safeFilename } from '../io/projectFile';
import type { DriveFormat, Presentation } from '../model/types';

const deps: DriveDeps = {
  fetch: (...args) => fetch(...args),
  token: getAccessToken,
  onUnauthorized: dropToken,
};

export const DRIVE_FORMATS: Record<DriveFormat, { label: string; hint: string }> = {
  project: { label: 'SlideCraft project', hint: 'Everything, including animations. Open it again here.' },
  pptx: { label: 'PowerPoint (.pptx)', hint: 'Open and edit in PowerPoint.' },
  slides: { label: 'Google Slides', hint: 'Converted to Google Slides for editing in your browser.' },
};

/** Which deck/format is uploading right now (for button spinners). */
export const useDriveBusy = create<{ busy: DriveFormat | null }>(() => ({ busy: null }));

async function blobFor(deck: Presentation, format: DriveFormat): Promise<{ blob: Blob; mime: string; name: string }> {
  const base = safeFilename(deck.title);
  if (format === 'project') return { blob: await exportProjectFile(deck), mime: PROJECT_MIME, name: `${base}.slidecraft.json` };
  const { exportPptx } = await import('../io/pptx/exportPptx');
  const { db } = await import('../storage/db');
  const { ASSET_PREFIX, isAssetSrc } = await import('../storage/assets');
  const { blob } = await exportPptx(deck, {
    loadImage: async (src) => {
      if (isAssetSrc(src)) return (await db.assets.get(src.slice(ASSET_PREFIX.length)))?.blob ?? null;
      const r = await fetch(src).catch(() => null);
      return r?.ok ? r.blob() : null;
    },
  });
  return { blob, mime: PPTX_MIME, name: format === 'slides' ? base : `${base}.pptx` };
}

/**
 * Save the open deck to Google Drive (in a "SlideCraft" folder). The first save creates the
 * file; later saves of the same format update it, so Drive keeps one copy with version history.
 */
export async function saveToDrive(format: DriveFormat): Promise<{ webViewLink?: string; updated: boolean }> {
  const deck = useEditor.getState().deck;
  if (!deck) throw new Error('No presentation is open.');
  useDriveBusy.setState({ busy: format });
  try {
    const { blob, mime, name } = await blobFor(deck, format);
    const existing = deck.drive?.[format];
    const reuse = existing && (await fileExists(deps, existing.fileId));
    const folderId = reuse ? undefined : await ensureFolder(deps);
    const file = await uploadFile(deps, {
      name,
      mimeType: mime,
      blob,
      fileId: reuse ? existing!.fileId : undefined,
      folderId,
      convertTo: format === 'slides' ? SLIDES_MIME : undefined,
    });
    useEditor.getState().update(
      (d) => {
        d.drive = { ...(d.drive ?? {}), [format]: { fileId: file.id, name: file.name, webViewLink: file.webViewLink, savedAt: Date.now() } };
      },
      { key: 'drive-link' },
    );
    return { webViewLink: file.webViewLink, updated: !!reuse };
  } finally {
    useDriveBusy.setState({ busy: null });
  }
}

/** Presentations this app saved to Drive. */
export async function listDriveDecks(): Promise<DriveFile[]> {
  const folderId = await ensureFolder(deps);
  const files = await listFiles(deps, folderId);
  return files.filter((f) => f.mimeType === SLIDES_MIME || f.name.endsWith('.pptx') || f.name.endsWith('.json'));
}

/** Download a Drive file as a File the normal importer understands (.json or .pptx). */
export async function fetchDriveFile(file: DriveFile): Promise<File> {
  const blob = await downloadFile(deps, file);
  const isProject = file.name.endsWith('.json');
  const name = isProject || file.name.endsWith('.pptx') ? file.name : `${file.name}.pptx`;
  return new File([blob], name, { type: isProject ? PROJECT_MIME : PPTX_MIME });
}
