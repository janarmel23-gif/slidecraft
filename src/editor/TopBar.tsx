import { useEffect, useRef, useState } from 'react';
import { useEditor } from '../store/editorStore';
import { useSaveStatus } from '../storage/autosave';
import { navigate } from '../app/router';
import { downloadBlob, exportProjectFile, safeFilename } from '../io/projectFile';
import { Icon } from '../ui/Icon';
import { useDismiss } from '../ui/ContextMenu';
import { downloadPptx, showNotice } from '../io/pptx/browser';
import { useGoogle } from '../cloud/google';
import { FileMenu, openTool } from './tools/Tools';
import { InsertMenu, ReviewMenu, ViewMenu } from './tools/InsertMenu';
import { LanguagePicker } from '../i18n/LanguagePicker';
import { PresentMenu } from '../present/PresentMenu';
import { DRIVE_FORMATS, reconnectDrive, saveToDrive, useDriveBusy, useDriveSync } from '../cloud/driveActions';
import { GoogleAccount, GoogleG, useGoogleSignIn } from '../cloud/ui/GoogleAccount';
import type { DriveFormat } from '../model/types';
import { ExportHost, openExport, type ExportKind } from '../io/render/ExportDialog';

export function TopBar() {
  const title = useEditor((s) => s.deck?.title ?? '');
  const canUndo = useEditor((s) => s.canUndo);
  const canRedo = useEditor((s) => s.canRedo);
  const status = useSaveStatus((s) => s.status);
  const [draft, setDraft] = useState(title);

  useEffect(() => {
    setDraft(title);
    document.title = `${title} · SlideCraft`;
  }, [title]);

  const commitTitle = () => {
    const t = draft.trim() || 'Untitled presentation';
    if (t !== title) useEditor.getState().update((d) => void (d.title = t));
    else setDraft(t);
  };

  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useDismiss(menu, menuRef, () => setMenu(false));

  const downloadProject = async () => {
    setMenu(false);
    const deck = useEditor.getState().deck;
    if (!deck) return;
    downloadBlob(await exportProjectFile(deck), `${safeFilename(deck.title)}.slidecraft.json`);
  };

  const downloadPowerPoint = async () => {
    setMenu(false);
    const deck = useEditor.getState().deck;
    if (!deck) return;
    setBusy(true);
    try {
      const warnings = await downloadPptx(deck);
      showNotice('PowerPoint file downloaded', warnings, warnings.length ? 'info' : 'success');
    } catch (e) {
      showNotice('Could not create the PowerPoint file', [e instanceof Error ? e.message : String(e)], 'info');
    } finally {
      setBusy(false);
    }
  };

  const googleUser = useGoogle((s) => s.user);
  const driveBusy = useDriveBusy((s) => s.busy);
  const driveLinks = useEditor((s) => s.deck?.drive);
  const { start: startSignIn, dialog: signInDialog } = useGoogleSignIn();

  const toDrive = async (format: DriveFormat) => {
    setMenu(false);
    if (!useGoogle.getState().user && !(await startSignIn())) return;
    try {
      const { webViewLink, updated } = await saveToDrive(format);
      showNotice(
        `${updated ? 'Updated in' : 'Saved to'} Google Drive · ${DRIVE_FORMATS[format].label}`,
        format === 'project' ? [] : ['Animations stay in SlideCraft; the Drive copy keeps slides, transitions and notes.'],
        'success',
        webViewLink ? { href: webViewLink, label: 'Open in Google Drive' } : undefined,
      );
    } catch (e) {
      showNotice('Could not save to Google Drive', [e instanceof Error ? e.message : String(e)], 'info');
    }
  };
  const lastSaved = driveLinks?.project?.savedAt;
  const sync = useDriveSync();
  const syncLabel =
    sync.state === 'saving' || sync.state === 'pending'
      ? 'Saving to Drive…'
      : sync.state === 'saved'
        ? 'Saved to Drive'
        : sync.state === 'needs-auth'
          ? 'Reconnect Drive'
          : sync.state === 'error'
            ? 'Drive save failed · Retry'
            : null;

  return (
    <header className="topbar">
      <button className="tb-home" title="All presentations" onClick={() => navigate({ name: 'home' })}>
        <Icon name="home" />
        <span>Home</span>
      </button>
      <FileMenu />
      <InsertMenu />
      <ViewMenu />
      <ReviewMenu />
      <div className="tb-divider" />
      <button className="top-icon" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => useEditor.getState().undo()}>
        <Icon name="undo" />
      </button>
      <button className="top-icon" title="Redo (Ctrl+Y)" disabled={!canRedo} onClick={() => useEditor.getState().redo()}>
        <Icon name="redo" />
      </button>
      <span className={`save-status ${status}`} role="status">
        {status === 'saving' ? 'Saving…' : status === 'error' ? 'Not saved: storage error' : 'All changes saved'}
      </span>
      <input
        className="title-input"
        value={draft}
        aria-label="Presentation title"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitTitle}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            setDraft(title);
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
      <div className="tb-spacer" />
      <PresentMenu />
      <div className="menu-wrap" ref={menuRef}>
        <button className="btn light" aria-haspopup="menu" aria-expanded={menu} disabled={busy} onClick={() => setMenu((m) => !m)}>
          <Icon name="download" /> {busy ? 'Preparing…' : 'Download'} <Icon name="chevronDown" size={14} />
        </button>
        {menu && (
          <div className="dropdown" role="menu">
            <button role="menuitem" onClick={() => void downloadPowerPoint()}>
              <span aria-hidden="true" className="dd-icon pptx">P</span>
              <span>
                <strong>PowerPoint (.pptx)</strong>
                <span className="muted small">Open and edit in PowerPoint, Keynote or Google Slides</span>
              </span>
            </button>
            <button role="menuitem" onClick={() => { setMenu(false); openExport('pdf' as ExportKind); }}>
              <span aria-hidden="true" className="dd-icon pdf">PDF</span>
              <span>
                <strong>PDF (.pdf)</strong>
                <span className="muted small">Print, email or share; optional speaker-notes pages</span>
              </span>
            </button>
            <button role="menuitem" onClick={() => { setMenu(false); openExport('png' as ExportKind); }}>
              <span aria-hidden="true" className="dd-icon png">PNG</span>
              <span>
                <strong>PNG image</strong>
                <span className="muted small">Sharp pictures of slides; transparent background option</span>
              </span>
            </button>
            <button role="menuitem" onClick={() => { setMenu(false); openExport('jpg' as ExportKind); }}>
              <span aria-hidden="true" className="dd-icon jpg">JPG</span>
              <span>
                <strong>JPG image</strong>
                <span className="muted small">Smaller pictures for social media and messaging</span>
              </span>
            </button>
            <button role="menuitem" onClick={() => { setMenu(false); openExport('html' as ExportKind); }}>
              <span aria-hidden="true" className="dd-icon html">WEB</span>
              <span>
                <strong>Web page (.html)</strong>
                <span className="muted small">One file that plays the show with animations, in any browser</span>
              </span>
            </button>
            <button role="menuitem" onClick={() => { setMenu(false); openTool('saveBrand'); }}>
              <span aria-hidden="true" className="dd-icon brand">★</span>
              <span>
                <strong>Save to Brand Kit</strong>
                <span className="muted small">Keep a logo or page you made as a Brand Kit logo, no re-upload</span>
              </span>
            </button>
            <button role="menuitem" onClick={() => void downloadProject()}>
              <span aria-hidden="true" className="dd-icon json">S</span>
              <span>
                <strong>SlideCraft project (.json)</strong>
                <span className="muted small">Everything, including animations; reopen it here later</span>
              </span>
            </button>
            <div className="dd-section">
              <GoogleG size={14} /> Save to Google Drive {googleUser ? <span className="muted small">· {googleUser.email}</span> : <span className="muted small">· optional</span>}
            </div>
            {googleUser ? (
              (Object.keys(DRIVE_FORMATS) as DriveFormat[]).map((f) => (
                <button key={f} role="menuitem" disabled={!!driveBusy} onClick={() => void toDrive(f)}>
                  <span aria-hidden="true" className={`dd-icon ${f === 'slides' ? 'slides' : f === 'pptx' ? 'pptx' : 'json'}`}>{f === 'slides' ? 'G' : f === 'pptx' ? 'P' : 'S'}</span>
                  <span>
                    <strong>
                      {DRIVE_FORMATS[f].label}
                      {driveLinks?.[f] && <span className="saved-pill">saved · updates the same file</span>}
                    </strong>
                    <span className="muted small">{driveBusy === f ? 'Uploading…' : DRIVE_FORMATS[f].hint}</span>
                  </span>
                </button>
              ))
            ) : (
              <button role="menuitem" onClick={() => { setMenu(false); void startSignIn(); }}>
                <span aria-hidden="true" className="dd-icon google"><GoogleG size={18} /></span>
                <span>
                  <strong>Sign in with Google to save to Drive</strong>
                  <span className="muted small">Optional. Only files SlideCraft creates are accessible.</span>
                </span>
              </button>
            )}
          </div>
        )}
      </div>
      {googleUser && sync.enabled && syncLabel && (
        <button
          className={`drive-sync ${sync.state}`}
          disabled={sync.state !== 'needs-auth' && sync.state !== 'error'}
          title={sync.message ?? (sync.at ? `Last saved to Google Drive at ${new Date(sync.at).toLocaleTimeString()}` : 'Saving to your SlideCraft folder in Google Drive')}
          onClick={() => void reconnectDrive()}
          aria-live="polite"
        >
          <GoogleG size={14} /> {syncLabel}
        </button>
      )}
      {googleUser && !sync.enabled && driveLinks?.project && (
        <button
          className="top-icon drive-quick"
          disabled={!!driveBusy}
          title={`Save to Google Drive (last saved ${lastSaved ? new Date(lastSaved).toLocaleTimeString() : ''})`}
          onClick={() => void toDrive('project')}
        >
          {driveBusy === 'project' ? '…' : <GoogleG size={18} />}
        </button>
      )}
      <LanguagePicker light />
      <GoogleAccount compact light />
      {signInDialog}
      <ExportHost />
    </header>
  );
}
