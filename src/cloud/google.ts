import { create } from 'zustand';

/**
 * "Continue with Google" (sign up or sign in) using Google Identity Services (token model), so the
 * app can save straight to the user's Google Drive without any server.
 *
 * - Nothing loads from Google until the user clicks the Google button (or is already signed in).
 * - Scope `drive.file`: the app can only see files it created (or that the user opens with it),
 *   never the rest of their Drive.
 * - The access token is kept for this browser tab session only (sessionStorage), so a reload does
 *   not ask again; the profile (name, email, picture) is kept in this browser so the account chip
 *   survives a restart. Sign-out revokes the token.
 *
 * A Google OAuth Client ID is required (see README → "Google sign-in and Drive"). It comes from
 * the VITE_GOOGLE_CLIENT_ID build variable, or can be pasted into the app (stored locally).
 */

export const DRIVE_SCOPES = 'openid email profile https://www.googleapis.com/auth/drive.file';
const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const LS_CLIENT = 'slidecraft.googleClientId';
const LS_USER = 'slidecraft.googleUser';
const SS_TOKEN = 'slidecraft.googleToken';

export interface GoogleUser {
  name: string;
  email: string;
  picture?: string;
}

// ---- Minimal typings for the bits of Google Identity Services we use ----
interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}
interface TokenClient {
  requestAccessToken(opts?: { prompt?: string; login_hint?: string }): void;
}
interface GoogleOAuth2 {
  initTokenClient(cfg: {
    client_id: string;
    scope: string;
    callback: (r: TokenResponse) => void;
    error_callback?: (e: { type: string; message?: string }) => void;
  }): TokenClient;
  revoke(token: string, done?: () => void): void;
  hasGrantedAllScopes?(r: TokenResponse, ...scopes: string[]): boolean;
}
declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

function storage(kind: 'local' | 'session') {
  const target = () => (kind === 'local' ? localStorage : sessionStorage);
  return {
    get(key: string): string | null {
      try {
        return target().getItem(key);
      } catch {
        return null;
      }
    },
    set(key: string, value: string | null) {
      try {
        if (value == null) target().removeItem(key);
        else target().setItem(key, value);
      } catch {
        /* private mode: ignore */
      }
    },
  };
}
const safeStorage = storage('local');
const tabStorage = storage('session');

/** The OAuth Client ID: build-time variable first, then one pasted into the app. */
export function googleClientId(): string | null {
  const fromBuild = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
  return fromBuild || safeStorage.get(LS_CLIENT)?.trim() || null;
}
export const clientIdFromBuild = () => !!(import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();

export function isValidClientId(id: string): boolean {
  return /^[\w-]+\.apps\.googleusercontent\.com$/.test(id.trim());
}

export function setGoogleClientId(id: string | null) {
  safeStorage.set(LS_CLIENT, id?.trim() || null);
  client = null;
  clientFor = null;
  useGoogle.setState({ configured: !!googleClientId() });
  preloadGoogle();
}

function storedUser(): GoogleUser | null {
  try {
    const raw = safeStorage.get(LS_USER);
    return raw ? (JSON.parse(raw) as GoogleUser) : null;
  } catch {
    return null;
  }
}

type Token = { value: string; expiresAt: number };
function storedToken(): Token | null {
  try {
    const raw = tabStorage.get(SS_TOKEN);
    const t = raw ? (JSON.parse(raw) as Token) : null;
    return t?.value && Date.now() < t.expiresAt ? t : null;
  } catch {
    return null;
  }
}

let token: Token | null = storedUser() ? storedToken() : null;

export const useGoogle = create<{
  user: GoogleUser | null;
  busy: boolean;
  configured: boolean;
  error: string | null;
  /** True while we hold a usable access token, so Drive works without asking Google again. */
  connected: boolean;
}>(() => ({
  user: storedUser(),
  busy: false,
  configured: !!googleClientId(),
  error: null,
  connected: !!token,
}));

let client: TokenClient | null = null;
let clientFor: string | null = null;
let gisLoading: Promise<void> | null = null;
/** The request waiting for Google's answer (one at a time; GIS has a single callback). */
let pending: { resolve: (t: string) => void; reject: (e: Error) => void } | null = null;

function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  gisLoading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      gisLoading = null;
      reject(new Error('Could not reach Google. Check your internet connection.'));
    };
    document.head.appendChild(s);
  });
  return gisLoading;
}

/**
 * Load Google's script ahead of time, so a click can open Google's window straight away.
 * Browsers block pop-ups that open too long after the click.
 */
export function preloadGoogle() {
  if (googleClientId()) void loadGis().catch(() => undefined);
}

function setToken(t: Token | null) {
  token = t;
  tabStorage.set(SS_TOKEN, t ? JSON.stringify(t) : null);
  useGoogle.setState({ connected: !!t });
}

function tokenClient(oauth: GoogleOAuth2, id: string): TokenClient {
  if (client && clientFor === id) return client;
  clientFor = id;
  client = oauth.initTokenClient({
    client_id: id,
    scope: DRIVE_SCOPES,
    // Set once at creation, so they hand Google's answer to whichever request is waiting.
    callback: (r) => {
      const p = pending;
      pending = null;
      if (!p) return;
      if (r.error || !r.access_token) return p.reject(new Error(r.error_description || r.error || 'Sign-in was cancelled.'));
      if (oauth.hasGrantedAllScopes && !oauth.hasGrantedAllScopes(r, DRIVE_FILE_SCOPE)) {
        return p.reject(new Error('Please allow SlideCraft to use Google Drive files it creates (tick the Drive box on Google’s screen) so it can save there.'));
      }
      setToken({ value: r.access_token, expiresAt: Date.now() + Math.max(60, (r.expires_in ?? 3600) - 60) * 1000 });
      p.resolve(r.access_token);
    },
    error_callback: (e) => {
      const p = pending;
      pending = null;
      if (!p) return;
      const message =
        e.type === 'popup_closed'
          ? 'The Google window was closed before you finished.'
          : e.type === 'popup_failed_to_open'
            ? 'Your browser blocked the Google window. Allow pop-ups for this site and try again.'
            : e.message || 'Sign-in failed.';
      p.reject(new Error(message));
    },
  });
  return client;
}

function requestToken(prompt: '' | 'consent' | 'select_account'): Promise<string> {
  const id = googleClientId();
  if (!id) return Promise.reject(new Error('Google sign-in is not set up yet.'));
  const oauth = window.google?.accounts?.oauth2;
  if (!oauth) return Promise.reject(new Error('Google sign-in did not load.'));
  pending?.reject(new Error('Sign-in was restarted.'));
  return new Promise<string>((resolve, reject) => {
    pending = { resolve, reject };
    const hint = useGoogle.getState().user?.email;
    tokenClient(oauth, id).requestAccessToken({ prompt, ...(hint && prompt !== 'select_account' ? { login_hint: hint } : {}) });
  });
}

/**
 * Sign up or sign in with Google: shows Google's account chooser (new users can create a Google
 * account there), asks for Drive access and remembers who signed in.
 */
export async function signIn(): Promise<GoogleUser> {
  useGoogle.setState({ busy: true, error: null });
  try {
    await loadGis();
    const access = await requestToken('select_account');
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${access}` } });
    if (!res.ok) throw new Error('Could not read your Google profile.');
    const p = (await res.json()) as { name?: string; email?: string; picture?: string };
    const user: GoogleUser = { name: p.name || p.email || 'Google user', email: p.email || '', picture: p.picture };
    safeStorage.set(LS_USER, JSON.stringify(user));
    useGoogle.setState({ user, busy: false });
    return user;
  } catch (e) {
    if (!useGoogle.getState().user) setToken(null);
    useGoogle.setState({ busy: false, error: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

/** Thrown when Drive work needs a click from the user before Google will hand out a token. */
export class NeedsGoogleSignIn extends Error {}

/** Do we hold a token that works right now (no Google window needed)? */
export const hasValidToken = () => !!token && Date.now() < token.expiresAt;

/**
 * A valid access token. When it has expired Google is asked again, which may open a small
 * window, so call this straight from a click. Pass `interactive: false` for background work: it
 * then fails instead of opening a window the browser would block.
 */
export async function getAccessToken(opts: { interactive?: boolean } = {}): Promise<string> {
  if (token && Date.now() < token.expiresAt) return token.value;
  if (token) setToken(null);
  if (!useGoogle.getState().user) throw new NeedsGoogleSignIn('Please sign in with Google first.');
  if (opts.interactive === false) throw new NeedsGoogleSignIn('Your Google session ended. Click “Reconnect” to keep saving to Drive.');
  await loadGis();
  return requestToken('');
}

/** Forget the current token (e.g. after Google answers 401) so the next call gets a fresh one. */
export function dropToken() {
  setToken(null);
}

export function signOut() {
  const t = token?.value;
  setToken(null);
  pending = null;
  if (t) window.google?.accounts?.oauth2?.revoke(t);
  safeStorage.set(LS_USER, null);
  useGoogle.setState({ user: null, error: null });
}
