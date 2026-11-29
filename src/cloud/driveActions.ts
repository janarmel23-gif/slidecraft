import { create } from 'zustand';
import { produce } from 'immer';
import { dropToken, getAccessToken, NeedsGoogleSignIn, useGoogle } from './google';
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
import type { DriveFormat, DriveLink, Presentation } from '../model/types';

/** Background work: never opens a Google window (the browser would block it). */
const quietDeps: DriveDeps = {
  fetch: (...args) => fetch(...args),
  token: () => getAccessToken({ interactive: false }),
  onUnauthorized: dropToken,
};
/** Work started by a click: may open Google's window to refresh the token. */
const deps: DriveDeps = {
  fetch: (...args) => fetch(...args),
  token: () => getAccessToken(),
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

/** Upload one format of a deck: updates the file saved before, or creates one in the SlideCraft folder. */
async function upload(d: DriveDeps, deck: Presentation, format: DriveFormat): Promise<{ link: DriveLink; updated: boolean }> {
  const { blob, mime, name } = await blobFor(deck, format);
  const existing = deck.drive?.[format];
  const reuse = !!existing && (await fileExists(d, existing.fileId));
  const folderId = reuse ? undefined : await ensureFolder(d);
  const file = await uploadFile(d, {
    name,
    mimeType: mime,
    blob,
    fileId: reuse ? existing.fileId : undefined,
    folderId,
    convertTo: format === 'slides' ? SLIDES_MIME : undefined,
  });
  return { link: { fileId: file.id, name: file.name, webViewLink: file.webViewLink, savedAt: Date.now() }, updated: reuse };
}

/** True while we write a Drive link into the open deck, so auto-save to Drive ignores that change. */
let applyingLink = false;

/** Remember where a deck lives in Drive: in the open editor (without an undo step) and in this browser. */
async function rememberLink(deckId: string, format: DriveFormat, link: DriveLink) {
  const open = useEditor.getState().deck;
  if (open?.id === deckId) {
    applyingLink = true;
    try {
      useEditor.setState({ deck: produce(open, (d) => void (d.drive = { ...(d.drive ?? {}), [format]: link })) });
    } finally {
      applyingLink = false;
    }
  }
  const { db } = await import('../storage/db');
  await db.decks
    .where('id')
    .equals(deckId)
    .modify((d) => void (d.drive = { ...(d.drive ?? {}), [format]: link }));
}

/**
 * Save the open deck to Google Drive (in a "SlideCraft" folder). The first save creates the
 * file; later saves of the same format update it, so Drive keeps one copy with version history.
 * Call it from a click: it asks Google for access first, before the slow export, so the browser
 * still allows Google's window.
 */
export async function saveToDrive(format: DriveFormat): Promise<{ webViewLink?: string; updated: boolean }> {
  const deck = useEditor.getState().deck;
  if (!deck) throw new Error('No presentation is open.');
  useDriveBusy.setState({ busy: format });
  try {
    await getAccessToken();
    const latest = useEditor.getState().deck ?? deck;
    const { link, updated } = await upload(deps, latest, format);
    await rememberLink(latest.id, format, link);
    if (format === 'project') useDriveSync.setState({ state: 'saved', at: link.savedAt, message: null });
    return { webViewLink: link.webViewLink, updated };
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

// ------------------------------------------------------------------ Save to Drive as you work

const LS_AUTOSYNC = 'slidecraft.driveAutoSave';

export type DriveSyncState = 'off' | 'idle' | 'pending' | 'saving' | 'saved' | 'needs-auth' | 'error';

/** Status of saving the open design to Google Drive automatically. */
export const useDriveSync = create<{ enabled: boolean; state: DriveSyncState; at: number | null; message: string | null }>(() => ({
  enabled: readAutoSync(),
  state: 'idle',
  at: null,
  message: null,
}));

function readAutoSync(): boolean {
  try {
    return localStorage.getItem(LS_AUTOSYNC) !== 'off';
  } catch {
    return true;
  }
}

/** Turn "save to Google Drive as I work" on or off (on by default once signed in). */
export function setDriveAutoSave(on: boolean) {
  try {
    localStorage.setItem(LS_AUTOSYNC, on ? 'on' : 'off');
  } catch {
    /* private mode */
  }
  useDriveSync.setState({ enabled: on, state: on ? 'idle' : 'off', message: null });
  if (on) void syncNow();
}

let syncing: Promise<void> | null = null;
let again = false;

/** Save the open design to Drive as a SlideCraft project now (quietly; never opens a Google window). */
export async function syncNow(): Promise<void> {
  const { user, connected } = useGoogle.getState();
  const deck = useEditor.getState().deck;
  if (!user || !deck || !useDriveSync.getState().enabled) return;
  if (!connected) return void useDriveSync.setState({ state: 'needs-auth', message: 'Reconnect Google to keep saving to Drive.' });
  if (syncing) {
    again = true;
    return syncing;
  }
  syncing = (async () => {
    useDriveSync.setState({ state: 'saving', message: null });
    try {
      const { link } = await upload(quietDeps, deck, 'project');
      await rememberLink(deck.id, 'project', link);
      useDriveSync.setState({ state: 'saved', at: link.savedAt, message: null });
    } catch (e) {
      const needsAuth = e instanceof NeedsGoogleSignIn || (e as { status?: number }).status === 401;
      useDriveSync.setState({ state: needsAuth ? 'needs-auth' : 'error', message: e instanceof Error ? e.message : String(e) });
      again = false;
    } finally {
      syncing = null;
    }
    if (again) {
      again = false;
      await syncNow();
    }
  })();
  return syncing;
}

/** Ask Google again from a click (opens Google's window if needed), then save. */
export async function reconnectDrive(): Promise<void> {
  try {
    await getAccessToken();
  } catch (e) {
    useDriveSync.setState({ state: 'needs-auth', message: e instanceof Error ? e.message : String(e) });
    return;
  }
  await syncNow();
}

/**
 * While a design is open and the user is signed in with Google, save it to their Drive a few
 * seconds after each change. Returns a function that stops it (and saves any last change).
 */
export function startDriveSync(delayMs = 4000): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const st = useDriveSync.getState();
  useDriveSync.setState({ state: st.enabled ? 'idle' : 'off', at: useEditor.getState().deck?.drive?.project?.savedAt ?? null, message: null });

  const schedule = () => {
    if (!useGoogle.getState().user || !useDriveSync.getState().enabled) return;
    clearTimeout(timer);
    useDriveSync.setState({ state: 'pending' });
    timer = setTimeout(() => void syncNow(), delayMs);
  };

  const unsubEditor = useEditor.subscribe((s, prev) => {
    if (applyingLink || !s.deck || s.deck === prev.deck || !prev.deck || s.deck.id !== prev.deck.id) return;
    schedule();
  });
  // Signing in (or reconnecting) while a design is open saves it right away.
  const unsubGoogle = useGoogle.subscribe((s, prev) => {
    if (s.user && s.connected && (!prev.user || !prev.connected)) schedule();
    if (!s.user && prev.user) {
      clearTimeout(timer);
      useDriveSync.setState({ state: 'idle', message: null });
    }
  });
  // Save the first time, so a design that was never in Drive gets there without an edit.
  if (useGoogle.getState().user && !useEditor.getState().deck?.drive?.project) schedule();

  return () => {
    unsubEditor();
    unsubGoogle();
    const wasPending = useDriveSync.getState().state === 'pending';
    clearTimeout(timer);
    if (wasPending) void syncNow();
  };
}

/** Copy every design in this browser to Drive as SlideCraft projects (from a click). */
export async function backupAllToDrive(onProgress?: (done: number, total: number) => void): Promise<{ saved: number; failed: string[] }> {
  await getAccessToken();
  const { db } = await import('../storage/db');
  const { migrate } = await import('../model/migrations');
  const all = await db.decks.toArray();
  const failed: string[] = [];
  let saved = 0;
  onProgress?.(0, all.length);
  for (const raw of all) {
    const open = useEditor.getState().deck;
    const deck = open?.id === raw.id ? open : migrate(raw);
    try {
      const { link } = await upload(deps, deck, 'project');
      await rememberLink(deck.id, 'project', link);
      saved++;
    } catch (e) {
      if (e instanceof NeedsGoogleSignIn) throw e;
      failed.push(deck.title);
    }
    onProgress?.(saved + failed.length, all.length);
  }
  return { saved, failed };
}
