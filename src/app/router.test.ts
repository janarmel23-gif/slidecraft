import { describe, expect, it } from 'vitest';
import { parseHash, routePath, type Route } from './router';

describe('router', () => {
  it('round-trips every route', () => {
    const routes: Route[] = [
      { name: 'home' },
      { name: 'home', section: 'templates' },
      { name: 'home', section: 'designs' },
      { name: 'create', id: 'Social Media' },
      { name: 'tools' },
      { name: 'statistical' },
      { name: 'project', id: 'a b/c' },
      { name: 'edit', id: 'deck1' },
      { name: 'presenter', id: 'deck1' },
    ];
    for (const r of routes) expect(parseHash('#' + routePath(r))).toEqual(r);
  });

  it('goes home for anything unknown', () => {
    for (const h of ['', '#/', '#/nope', '#/edit', '#/project']) expect(parseHash(h)).toEqual({ name: 'home' });
    expect(parseHash('#/edit/%E0%A4%A')).toEqual({ name: 'edit', id: '%E0%A4%A' });
  });
});
