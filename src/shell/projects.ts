import { create } from 'zustand';
import { z } from 'zod';
import { uid } from '../model/factories';

/** A website or system of the user's, added on the All tools page. Kept in this browser only. */
export interface Project {
  id: string;
  name: string;
  url: string;
  icon: string;
  description: string;
  /** Show it inside SlideCraft; otherwise it opens in a new tab. */
  inside: boolean;
}

const KEY = 'slidecraft.projects';

/**
 * A full http(s) address from what the user typed ("mysite.com" works too), or null.
 * Other schemes, such as javascript:, are refused because the address becomes a link.
 */
export function normalizeUrl(text: string): string | null {
  const t = text.trim();
  if (!t || /[\s\\]/.test(t)) return null;
  const isLocal = /^(localhost|127\.0\.0\.1|10\.\d|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(t);
  // "host:8080" is an address with a port; any other "word:" is a scheme.
  const hasScheme = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(t);
  try {
    const url = new URL(hasScheme ? t : `${isLocal ? 'http' : 'https'}://${t}`);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!hasScheme && !isLocal && !url.hostname.includes('.')) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Browsers refuse to show an http:// page inside an https:// one (this computer is allowed). */
export function canOpenInside(url: string, pageProtocol = window.location.protocol): boolean {
  const u = new URL(url);
  return u.protocol === 'https:' || pageProtocol !== 'https:' || u.hostname === 'localhost' || u.hostname === '127.0.0.1';
}

export const opensInside = (p: Project) => p.inside && canOpenInside(p.url);

const ProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  url: z.string().refine((u) => normalizeUrl(u) === u),
  icon: z.string(),
  description: z.string(),
  inside: z.boolean(),
});

function load(): Project[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(list)) return [];
    return list.flatMap((item) => {
      const r = ProjectSchema.safeParse(item);
      return r.success ? [r.data] : [];
    });
  } catch {
    return [];
  }
}

export const useProjects = create<{ projects: Project[] }>(() => ({ projects: load() }));

function save(projects: Project[]) {
  useProjects.setState({ projects });
  try {
    localStorage.setItem(KEY, JSON.stringify(projects));
  } catch {
    /* private mode: kept until the page is closed */
  }
}

export function saveProject(p: Omit<Project, 'id'> & { id?: string }) {
  const { projects } = useProjects.getState();
  if (p.id && projects.some((x) => x.id === p.id)) save(projects.map((x) => (x.id === p.id ? { ...p, id: x.id } : x)));
  else save([...projects, { ...p, id: uid() }]);
}

export function removeProject(id: string) {
  save(useProjects.getState().projects.filter((p) => p.id !== id));
}

// Keep other open tabs up to date, so one tab never overwrites what another added.
window.addEventListener('storage', (e) => {
  if (e.key === KEY) useProjects.setState({ projects: load() });
});
