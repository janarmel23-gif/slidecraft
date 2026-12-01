import { useMemo, useSyncExternalStore } from 'react';

/** Tiny hash router: works on GitHub Pages without server rewrites. */
export type HomeSection = 'templates' | 'designs';
export type Route =
  | { name: 'home'; section?: HomeSection }
  /** Home with a "Create a design" group picked, e.g. #/create/Print. */
  | { name: 'create'; id: string }
  | { name: 'tools' }
  | { name: 'statistical' }
  /** A project the user added on the All tools page, opened inside SlideCraft. */
  | { name: 'project'; id: string }
  | { name: 'edit'; id: string }
  | { name: 'presenter'; id: string };

const WITH_ID = ['create', 'project', 'edit', 'presenter'] as const;

function decode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export function parseHash(hash: string): Route {
  const [page, id] = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const withId = WITH_ID.find((n) => n === page);
  if (withId && id) return { name: withId, id: decode(id) };
  if (page === 'tools' || page === 'statistical') return { name: page };
  if (page === 'templates' || page === 'designs') return { name: 'home', section: page };
  return { name: 'home' };
}

/** The hash path of a route, for links: `<a href={'#' + routePath(r)}>`. */
export function routePath(route: Route): string {
  if (route.name === 'home') return `/${route.section ?? ''}`;
  return 'id' in route ? `/${route.name}/${encodeURIComponent(route.id)}` : `/${route.name}`;
}

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return useMemo(() => parseHash(hash), [hash]);
}

export function navigate(route: Route) {
  window.location.hash = routePath(route);
}

/** Open the presenter window for a deck (call from a click so the popup is allowed). */
export function openPresenterWindow(deckId: string) {
  const url = `${window.location.pathname}${window.location.search}#/presenter/${encodeURIComponent(deckId)}`;
  return window.open(url, `slidecraft-presenter-${deckId}`, 'width=1280,height=800');
}
