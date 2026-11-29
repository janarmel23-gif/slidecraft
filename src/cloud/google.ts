import { create } from 'zustand';

/**
 * Optional "Sign in with Google" using Google Identity Services (token model), so the app can
 * save to the user's Google Drive without any server.
 *
 * - Nothing loads from Google until the user clicks "Sign in with Google".
 * - Scope `drive.file`: the app can only see files it created (or that the user opens with it),
 *   never the rest of their Drive.
 * - The access token lives in memory only; the profile (name, email, picture) is kept in this
 *   browser so the account chip survives a reload. Sign-out revokes the token.
 *
 * A Google OAuth Client ID is required (see README → "Google sign-in and Drive"). It comes from
 * the VITE_GOOGLE_CLIENT_ID build variable, or can be pasted into the app (stored locally).
 */

export const DRIVE_SCOPES = 'openid email profile https://www.googleapis.com/auth/drive.file';
const LS_CLIENT = 'slidecraft.googleClientId';
const LS_USER = 'slidecraft.googleUser';

export interface GoogleUser {
  name: string;
  email: string;
  picture?: string;
}

// ---- Minimal typings for the bits of Google Identity Services we use ----
interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}
interface TokenClient {
  callback: (r: TokenResponse) => void;
  error_callback?: (e: { type: string; message?: string }) => void;
  requestAccessToken(opts?: { prompt?: string; hint?: string }): void;
}
interface GoogleOAuth2 {
  initTokenClient(cfg: {
    client_id: string;
    scope: string;
    callback: (r: TokenResponse) => void;
    error_callback?: (e: { type: string; message?: string }) => void;
  }): TokenClient;
  revoke(token: string, done?: () => void): void;
}
declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

const safeStorage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string | null) {
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      /* private mode: ignore */
    }
  },
};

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
  useGoogle.setState({ configured: !!googleClientId() });
}

function storedUser(): GoogleUser | null {
  try {
    const raw = safeStorage.get(LS_USER);
    return raw ? (JSON.parse(raw) as GoogleUser) : null;
  } catch {
    return null;
  }
}

export const useGoogle = create<{ user: GoogleUser | null; busy: boolean; configured: boolean; error: string | null }>(() => ({
  user: storedUser(),
  busy: false,
  configured: !!googleClientId(),
  error: null,
}));

let token: { value: string; expiresAt: number } | null = null;
let client: TokenClient | null = null;
let gisLoading: Promise<void> | null = null;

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

function requestToken(prompt: '' | 'consent' | 'select_account'): Promise<string> {
  const id = googleClientId();
  if (!id) return Promise.reject(new Error('Google sign-in is not set up yet.'));
  const oauth = window.google?.accounts?.oauth2;
  if (!oauth) return Promise.reject(new Error('Google sign-in did not load.'));
  return new Promise<string>((resolve, reject) => {
    client ??= oauth.initTokenClient({ client_id: id, scope: DRIVE_SCOPES, callback: () => undefined });
    client.callback = (r) => {
      if (r.error || !r.access_token) return reject(new Error(r.error_description || r.error || 'Sign-in was cancelled.'));
      token = { value: r.access_token, expiresAt: Date.now() + Math.max(60, (r.expires_in ?? 3600) - 60) * 1000 };
      resolve(r.access_token);
    };
    client.error_callback = (e) => reject(new Error(e.type === 'popup_closed' ? 'Sign-in window was closed.' : e.message || 'Sign-in failed.'));
    client.requestAccessToken({ prompt, hint: useGoogle.getState().user?.email });
  });
}

/** Show Google's account chooser and remember who signed in. */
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
    useGoogle.setState({ busy: false, error: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

/** A valid access token, asking Google again (usually silently) when it has expired. */
export async function getAccessToken(): Promise<string> {
  if (token && Date.now() < token.expiresAt) return token.value;
  if (!useGoogle.getState().user) throw new Error('Please sign in with Google first.');
  await loadGis();
  return requestToken('');
}

/** Forget the current token (e.g. after Google answers 401) so the next call gets a fresh one. */
export function dropToken() {
  token = null;
}

export function signOut() {
  const t = token?.value;
  token = null;
  client = null;
  if (t) window.google?.accounts?.oauth2?.revoke(t);
  safeStorage.set(LS_USER, null);
  useGoogle.setState({ user: null, error: null });
}
