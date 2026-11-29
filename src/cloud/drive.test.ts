import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DriveError, downloadFile, ensureFolder, fileExists, listFiles, multipartBody, SLIDES_MIME, uploadFile, type DriveDeps } from './drive';
import { googleClientId, isValidClientId, setGoogleClientId } from './google';

type Call = { url: string; init: RequestInit };

function mockDeps(responses: (Response | ((c: Call) => Response))[]) {
  const calls: Call[] = [];
  const queue = [...responses];
  const deps: DriveDeps = {
    token: vi.fn(async () => 'TOKEN'),
    fetch: vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const call = { url: String(url), init: init ?? {} };
      calls.push(call);
      const next = queue.shift();
      if (!next) throw new Error('unexpected request ' + call.url);
      return typeof next === 'function' ? next(call) : next;
    }) as unknown as typeof fetch,
    onUnauthorized: vi.fn(),
  };
  return { deps, calls };
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('Google Drive client', () => {
  it('reuses the existing SlideCraft folder', async () => {
    const { deps, calls } = mockDeps([json({ files: [{ id: 'folder1' }] })]);
    expect(await ensureFolder(deps)).toBe('folder1');
    expect(decodeURIComponent(calls[0].url)).toContain("name='SlideCraft'");
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer TOKEN');
  });

  it('creates the folder when missing', async () => {
    const { deps, calls } = mockDeps([json({ files: [] }), json({ id: 'newFolder' })]);
    expect(await ensureFolder(deps)).toBe('newFolder');
    expect(calls[1].init.method).toBe('POST');
    expect(JSON.parse(calls[1].init.body as string)).toEqual({ name: 'SlideCraft', mimeType: 'application/vnd.google-apps.folder' });
  });

  it('creates files with a multipart upload into the folder, converting to Google Slides when asked', async () => {
    const { deps, calls } = mockDeps([json({ id: 'f1', name: 'Deck', mimeType: SLIDES_MIME, webViewLink: 'https://docs.google.com/x' })]);
    const file = await uploadFile(deps, { name: 'Deck', mimeType: 'application/x-pptx', blob: new Blob(['PK']), folderId: 'folder1', convertTo: SLIDES_MIME });
    expect(file.webViewLink).toBe('https://docs.google.com/x');
    const { url, init } = calls[0];
    expect(url).toContain('/upload/drive/v3/files?uploadType=multipart');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['Content-Type']).toMatch(/^multipart\/related; boundary=/);
    const body = await (init.body as Blob).text();
    expect(body).toContain('"parents":["folder1"]');
    expect(body).toContain(`"mimeType":"${SLIDES_MIME}"`);
    expect(body).toContain('Content-Type: application/x-pptx');
  });

  it('updates an existing file in place without moving it', async () => {
    const { deps, calls } = mockDeps([json({ id: 'f1', name: 'Deck.slidecraft.json', mimeType: 'application/json' })]);
    await uploadFile(deps, { name: 'Deck.slidecraft.json', mimeType: 'application/json', blob: new Blob(['{}']), fileId: 'f1', folderId: 'ignored' });
    expect(calls[0].url).toContain('/upload/drive/v3/files/f1?uploadType=multipart');
    expect(calls[0].init.method).toBe('PATCH');
    const body = await (calls[0].init.body as Blob).text();
    expect(body).not.toContain('parents');
    expect(body).not.toContain('"mimeType"');
  });

  it('builds a well-formed multipart body', async () => {
    const text = await multipartBody({ name: 'a' }, new Blob(['DATA']), 'text/plain', 'B').text();
    expect(text).toBe('--B\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{"name":"a"}\r\n--B\r\nContent-Type: text/plain\r\n\r\nDATA\r\n--B--');
  });

  it('lists, downloads (exporting Google Slides as .pptx) and checks files', async () => {
    const { deps, calls } = mockDeps([
      json({ files: [{ id: 'a', name: 'A.pptx', mimeType: 'x' }] }),
      new Response('bytes'),
      new Response('pptx'),
      json({ id: 'a', trashed: true }),
      json({ error: { message: 'File not found' } }, 404),
    ]);
    expect(await listFiles(deps, 'folder1')).toHaveLength(1);
    expect(decodeURIComponent(calls[0].url)).toContain("'folder1' in parents");
    expect(await (await downloadFile(deps, { id: 'a', mimeType: 'x' })).text()).toBe('bytes');
    expect(calls[1].url).toContain('/files/a?alt=media');
    await downloadFile(deps, { id: 'g', mimeType: SLIDES_MIME });
    expect(calls[2].url).toContain('/files/g/export?mimeType=');
    expect(await fileExists(deps, 'a')).toBe(false); // trashed
    expect(await fileExists(deps, 'gone')).toBe(false); // 404
  });

  it('retries once with a fresh token after 401, then reports errors clearly', async () => {
    const { deps } = mockDeps([json({}, 401), json({ files: [{ id: 'f' }] })]);
    expect(await ensureFolder(deps)).toBe('f');
    expect(deps.onUnauthorized).toHaveBeenCalledTimes(1);

    const failing = mockDeps([json({ error: { message: 'Quota exceeded' } }, 403)]);
    await expect(ensureFolder(failing.deps)).rejects.toEqual(new DriveError('Quota exceeded', 403));
  });
});

describe('Google client ID', () => {
  beforeEach(() => setGoogleClientId(null));

  it('validates and stores a pasted client ID', () => {
    // Ignore a Client ID set in a developer's .env.local.
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    expect(isValidClientId('123-abc.apps.googleusercontent.com')).toBe(true);
    expect(isValidClientId('not-a-client-id')).toBe(false);
    expect(googleClientId()).toBeNull();
    setGoogleClientId(' 123-abc.apps.googleusercontent.com ');
    expect(googleClientId()).toBe('123-abc.apps.googleusercontent.com');
    setGoogleClientId(null);
    expect(googleClientId()).toBeNull();
    vi.unstubAllEnvs();
  });
});
