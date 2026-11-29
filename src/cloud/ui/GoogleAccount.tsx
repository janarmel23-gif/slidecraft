import { useEffect, useRef, useState } from 'react';
import { clientIdFromBuild, googleClientId, isValidClientId, preloadGoogle, setGoogleClientId, signIn, signOut, useGoogle } from '../google';
import { backupAllToDrive, fetchDriveFile, listDriveDecks, setDriveAutoSave, useDriveSync } from '../driveActions';
import { showNotice } from '../../io/pptx/browser';
import { SLIDES_MIME, type DriveFile } from '../drive';
import { importFile } from '../../io/pptx/browser';
import { navigate } from '../../app/router';
import { Modal } from '../../ui/Modal';
import { useDismiss } from '../../ui/ContextMenu';
import { Icon } from '../../ui/Icon';

/** Google's multicolour "G" mark for the sign-in button. */
export function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/**
 * Starts sign-in, or opens the setup dialog when no Google Client ID is configured yet.
 * Returns true when the user ends up signed in.
 */
export function useGoogleSignIn() {
  const [setupOpen, setSetupOpen] = useState(false);
  const start = async (): Promise<boolean> => {
    if (!googleClientId()) {
      setSetupOpen(true);
      return false;
    }
    try {
      await signIn();
      return true;
    } catch {
      return false;
    }
  };
  const dialog = setupOpen ? (
    <ConnectGoogleDialog
      onClose={() => setSetupOpen(false)}
      onSaved={() => {
        setSetupOpen(false);
        void signIn().catch(() => undefined);
      }}
    />
  ) : null;
  return { start, dialog };
}

/** Header control: "Sign in with Google" (optional), or the signed-in account chip with a menu. */
export function GoogleAccount({ compact, light }: { compact?: boolean; light?: boolean }) {
  const { user, busy, error } = useGoogle();
  const [menu, setMenu] = useState(false);
  const [driveOpen, setDriveOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(menu, ref, () => setMenu(false));
  const { start, dialog } = useGoogleSignIn();
  const autoSave = useDriveSync((s) => s.enabled);
  const [backingUp, setBackingUp] = useState<string | null>(null);
  useEffect(() => preloadGoogle(), []);

  const backup = async () => {
    setMenu(false);
    setBackingUp('Starting…');
    try {
      const { saved, failed } = await backupAllToDrive((done, total) => setBackingUp(`${done} of ${total}`));
      showNotice(`Saved ${saved} design${saved === 1 ? '' : 's'} to your SlideCraft folder in Google Drive`, failed.length ? [`Could not save: ${failed.join(', ')}`] : [], failed.length ? 'info' : 'success');
    } catch (e) {
      showNotice('Could not save to Google Drive', [e instanceof Error ? e.message : String(e)], 'info');
    } finally {
      setBackingUp(null);
    }
  };

  if (!user) {
    return (
      <>
        <button className={`google-btn ${light ? 'on-dark' : ''}`} disabled={busy} onClick={() => void start()} title={error ?? 'Sign up or sign in with your Google account to save your work in Google Drive'}>
          <GoogleG /> {busy ? 'Connecting…' : compact ? 'Sign in' : 'Continue with Google'}
        </button>
        {dialog}
      </>
    );
  }

  return (
    <div className="menu-wrap" ref={ref}>
      <button className={`account-chip ${light ? 'on-dark' : ''}`} onClick={() => setMenu((m) => !m)} aria-haspopup="menu" aria-expanded={menu} title={user.email}>
        {user.picture ? <img src={user.picture} alt="" referrerPolicy="no-referrer" /> : <span className="avatar-fallback">{user.name.charAt(0)}</span>}
        {!compact && <span className="account-name">{user.name.split(' ')[0]}</span>}
      </button>
      {menu && (
        <div className="dropdown account-menu" role="menu">
          <div className="account-head">
            <strong>{user.name}</strong>
            <span className="muted small">{user.email}</span>
          </div>
          <button role="menuitem" onClick={() => { setMenu(false); setDriveOpen(true); }}>
            <span className="dd-icon drive"><Icon name="upload" size={16} /></span>
            <span>
              <strong>Open from Google Drive</strong>
              <span className="muted small">Presentations you saved from SlideCraft</span>
            </span>
          </button>
          <button role="menuitemcheckbox" aria-checked={autoSave} onClick={() => setDriveAutoSave(!autoSave)}>
            <span className={`dd-icon ${autoSave ? 'drive' : 'off'}`}>{autoSave ? <Icon name="upload" size={16} /> : <GoogleG size={16} />}</span>
            <span>
              <strong>Save to Google Drive as I work {autoSave ? '· On' : '· Off'}</strong>
              <span className="muted small">Each design you edit is saved to your SlideCraft folder in Drive</span>
            </span>
          </button>
          <button role="menuitem" disabled={!!backingUp} onClick={() => void backup()}>
            <span className="dd-icon drive"><Icon name="download" size={16} /></span>
            <span>
              <strong>{backingUp ? `Saving to Drive… ${backingUp}` : 'Save all my designs to Drive'}</strong>
              <span className="muted small">Copy every presentation and design in this browser to Drive now</span>
            </span>
          </button>
          <button role="menuitem" onClick={() => { setMenu(false); signOut(); }}>
            <span className="dd-icon out"><Icon name="x" size={16} /></span>
            <span>
              <strong>Sign out</strong>
              <span className="muted small">Your presentations stay in this browser</span>
            </span>
          </button>
        </div>
      )}
      {driveOpen && <DriveFilesDialog onClose={() => setDriveOpen(false)} />}
    </div>
  );
}

/** Explains how to create a Google OAuth Client ID and lets a self-hoster paste one. */
export function ConnectGoogleDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [value, setValue] = useState(googleClientId() ?? '');
  const valid = isValidClientId(value);
  const origin = window.location.origin;
  return (
    <Modal title="Connect Google sign-in" onClose={onClose}>
      <div className="connect-google">
        <p>
          <strong>Continue with Google</strong> lets anyone sign up or sign in with their Google account and save presentations and designs straight to their own Google
          Drive. To switch it on for this site, add a free Google OAuth Client ID (one-time setup by whoever hosts SlideCraft):
        </p>
        <ol>
          <li>
            Open <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noreferrer">Google Cloud Console</a>, create a project and{' '}
            <strong>enable the Google Drive API</strong>.
          </li>
          <li>
            Set up the <strong>OAuth consent screen</strong> (Audience: External) and add the scope <code>…/auth/drive.file</code>. While the app is in
            “Testing”, add each Google account that should sign in under <strong>Test users</strong>, or click <strong>Publish app</strong> so anyone can sign up.
          </li>
          <li>
            Go to <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Credentials</a> → <strong>Create credentials → OAuth client ID</strong> →
            Web application.
          </li>
          <li>
            Under <strong>Authorized JavaScript origins</strong> add <code>{origin}</code> (and your GitHub Pages address).
          </li>
          <li>Copy the Client ID and paste it below.</li>
        </ol>
        {clientIdFromBuild() ? (
          <p className="muted small">This site already has a Client ID built in.</p>
        ) : (
          <label className="field">
            <span>Google OAuth Client ID</span>
            <input value={value} placeholder="1234567890-abc123.apps.googleusercontent.com" onChange={(e) => setValue(e.target.value)} spellCheck={false} />
            {value && !valid && <span className="error small">This doesn’t look like a Client ID (it ends with .apps.googleusercontent.com).</span>}
          </label>
        )}
        <p className="muted small">
          SlideCraft only asks for access to files it creates (<code>drive.file</code>), never the rest of your Drive. The Client ID is public and safe to share; it is stored in
          this browser. Site owners can also set <code>VITE_GOOGLE_CLIENT_ID</code> when building.
        </p>
        <div className="row gap">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          {!clientIdFromBuild() && googleClientId() && (
            <button className="btn ghost" onClick={() => { setGoogleClientId(null); setValue(''); }}>
              Remove saved ID
            </button>
          )}
          <span className="grow" />
          <button
            className="btn primary"
            disabled={!clientIdFromBuild() && !valid}
            onClick={() => {
              if (!clientIdFromBuild()) setGoogleClientId(value);
              onSaved();
            }}
          >
            <GoogleG /> Save and sign in
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Lists presentations saved to Drive from SlideCraft and opens one. */
export function DriveFilesDialog({ onClose }: { onClose: () => void }) {
  const [files, setFiles] = useState<DriveFile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    listDriveDecks()
      .then(setFiles)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const open = async (f: DriveFile) => {
    setOpening(f.id);
    setError(null);
    try {
      const deck = await importFile(await fetchDriveFile(f));
      onClose();
      navigate({ name: 'edit', id: deck.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOpening(null);
    }
  };

  const kind = (f: DriveFile) => (f.mimeType === SLIDES_MIME ? 'Google Slides' : f.name.endsWith('.json') ? 'SlideCraft project' : 'PowerPoint');
  return (
    <Modal title="Open from Google Drive" onClose={onClose}>
      {error && <p className="error">{error}</p>}
      {files === null && !error && <p className="muted">Looking in your SlideCraft folder…</p>}
      {files?.length === 0 && <p className="muted">Nothing here yet. Use Download → Save to Google Drive in the editor.</p>}
      {files && files.length > 0 && (
        <ul className="drive-list">
          {files.map((f) => (
            <li key={f.id}>
              <button disabled={!!opening} onClick={() => void open(f)}>
                <span className={`dd-icon ${f.mimeType === SLIDES_MIME ? 'slides' : f.name.endsWith('.json') ? 'json' : 'pptx'}`}>
                  {f.mimeType === SLIDES_MIME ? 'G' : f.name.endsWith('.json') ? 'S' : 'P'}
                </span>
                <span className="drive-file">
                  <strong>{f.name}</strong>
                  <span className="muted small">
                    {kind(f)}
                    {f.modifiedTime ? ` · ${new Date(f.modifiedTime).toLocaleString()}` : ''}
                  </span>
                </span>
                {opening === f.id && <span className="muted small">Opening…</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
