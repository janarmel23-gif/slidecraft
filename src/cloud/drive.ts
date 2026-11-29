/**
 * Small Google Drive v3 client (browser fetch, no SDK). Dependencies are injected so the
 * request logic can be unit-tested without a network.
 */
export interface DriveDeps {
  fetch: typeof fetch;
  token: () => Promise<string>;
  /** Called once when Google says the token is no longer valid; the request is then retried. */
  onUnauthorized?: () => void;
}

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

export class DriveError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FIELDS = 'id,name,mimeType,modifiedTime,webViewLink,size';
export const FOLDER_MIME = 'application/vnd.google-apps.folder';
export const SLIDES_MIME = 'application/vnd.google-apps.presentation';
export const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
export const PROJECT_MIME = 'application/json';
export const APP_FOLDER = 'SlideCraft';

async function request(deps: DriveDeps, url: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const res = await deps.fetch(url, {
    ...init,
    headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${await deps.token()}` },
  });
  if (res.status === 401 && retry && deps.onUnauthorized) {
    deps.onUnauthorized();
    return request(deps, url, init, false);
  }
  if (!res.ok) {
    let message = `Google Drive error ${res.status}`;
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      /* not JSON */
    }
    throw new DriveError(message, res.status);
  }
  return res;
}

/** Escape a value for a Drive search query string. */
const q = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** Find the app's "SlideCraft" folder (created by this app), or create it. */
export async function ensureFolder(deps: DriveDeps, name = APP_FOLDER): Promise<string> {
  const query = `mimeType='${FOLDER_MIME}' and name='${q(name)}' and trashed=false`;
  const res = await request(deps, `${API}/files?q=${encodeURIComponent(query)}&fields=files(id,name)&spaces=drive`);
  const { files } = (await res.json()) as { files: { id: string }[] };
  if (files?.[0]) return files[0].id;
  const created = await request(deps, `${API}/files?fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME }),
  });
  return ((await created.json()) as { id: string }).id;
}

/** Build a multipart/related body: JSON metadata followed by the file bytes. */
export function multipartBody(metadata: object, blob: Blob, mimeType: string, boundary: string): Blob {
  return new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
    `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    blob,
    `\r\n--${boundary}--`,
  ]);
}

export interface UploadOptions {
  name: string;
  mimeType: string;
  blob: Blob;
  /** Update this existing file instead of creating a new one. */
  fileId?: string;
  folderId?: string;
  /** Ask Drive to convert on upload, e.g. a .pptx into Google Slides. */
  convertTo?: string;
}

/** Create a file in Drive, or replace the contents of an existing one. */
export async function uploadFile(deps: DriveDeps, o: UploadOptions): Promise<DriveFile> {
  const boundary = `slidecraft-${Math.random().toString(36).slice(2)}`;
  const metadata: Record<string, unknown> = { name: o.name };
  if (!o.fileId) {
    metadata.mimeType = o.convertTo ?? o.mimeType;
    if (o.folderId) metadata.parents = [o.folderId];
  }
  const url = o.fileId
    ? `${UPLOAD}/files/${encodeURIComponent(o.fileId)}?uploadType=multipart&fields=${FIELDS}`
    : `${UPLOAD}/files?uploadType=multipart&fields=${FIELDS}`;
  const res = await request(deps, url, {
    method: o.fileId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: multipartBody(metadata, o.blob, o.mimeType, boundary),
  });
  return (await res.json()) as DriveFile;
}

/** Files this app saved in its folder, newest first. */
export async function listFiles(deps: DriveDeps, folderId: string): Promise<DriveFile[]> {
  const query = `'${q(folderId)}' in parents and trashed=false and mimeType!='${FOLDER_MIME}'`;
  const res = await request(deps, `${API}/files?q=${encodeURIComponent(query)}&orderBy=modifiedTime desc&pageSize=100&fields=files(${FIELDS})`);
  return ((await res.json()) as { files: DriveFile[] }).files ?? [];
}

/** Download a file's bytes. Google Slides files are exported as .pptx. */
export async function downloadFile(deps: DriveDeps, file: Pick<DriveFile, 'id' | 'mimeType'>): Promise<Blob> {
  const url =
    file.mimeType === SLIDES_MIME
      ? `${API}/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(PPTX_MIME)}`
      : `${API}/files/${encodeURIComponent(file.id)}?alt=media`;
  const res = await request(deps, url);
  return res.blob();
}

/** Does this file still exist (and is it not in the trash)? */
export async function fileExists(deps: DriveDeps, fileId: string): Promise<boolean> {
  try {
    const res = await request(deps, `${API}/files/${encodeURIComponent(fileId)}?fields=id,trashed`);
    return !((await res.json()) as { trashed?: boolean }).trashed;
  } catch (e) {
    if (e instanceof DriveError && e.status === 404) return false;
    throw e;
  }
}
