import { useSyncExternalStore } from 'react';

/** Tiny hash router: works on GitHub Pages without server rewrites. */
export type Route = { name: 'home' } | { name: 'edit'; id: string };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'edit' && parts[1]) return { name: 'edit', id: decodeURIComponent(parts[1]) };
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
  window.location.hash = route.name === 'edit' ? `/edit/${encodeURIComponent(route.id)}` : '/';
}
