import { useSyncExternalStore } from 'react';

/** Tiny hash router: works on GitHub Pages without server rewrites. */
export type Route = { name: 'home' } | { name: 'edit'; id: string } | { name: 'presenter'; id: string };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'edit' && parts[1]) return { name: 'edit', id: decodeURIComponent(parts[1]) };
  if (parts[0] === 'presenter' && parts[1]) return { name: 'presenter', id: decodeURIComponent(parts[1]) };
  return { name: 'home' };
}

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseHash(hash);
}

export function navigate(route: Route) {
  window.location.hash = route.name === 'home' ? '/' : `/${route.name}/${encodeURIComponent(route.id)}`;
}

/** Open the presenter window for a deck (call from a click so the popup is allowed). */
export function openPresenterWindow(deckId: string) {
  const url = `${window.location.pathname}${window.location.search}#/presenter/${encodeURIComponent(deckId)}`;
  return window.open(url, `slidecraft-presenter-${deckId}`, 'width=1280,height=800');
}
