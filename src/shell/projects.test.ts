import { beforeEach, describe, expect, it } from 'vitest';
import { canOpenInside, normalizeUrl, removeProject, saveProject, useProjects } from './projects';

describe('project addresses', () => {
  it('completes what people type', () => {
    expect(normalizeUrl(' mysite.netlify.app ')).toBe('https://mysite.netlify.app/');
    expect(normalizeUrl('http://a.com/x?y=1')).toBe('http://a.com/x?y=1');
    expect(normalizeUrl('192.168.1.5:3000')).toBe('http://192.168.1.5:3000/');
    expect(normalizeUrl('localhost:8080/app')).toBe('http://localhost:8080/app');
    expect(normalizeUrl('mysite.com:8443')).toBe('https://mysite.com:8443/');
  });

  it('refuses anything that is not a web address', () => {
    for (const t of ['', 'hello', 'two words.com', 'javascript:alert(1)', 'data:text/html,x', 'file:///C:/a', 'D:\\Statistical'])
      expect(normalizeUrl(t), t).toBeNull();
  });

  it('knows which pages a browser will show inside', () => {
    expect(canOpenInside('https://a.com/', 'https:')).toBe(true);
    expect(canOpenInside('http://192.168.1.5/', 'https:')).toBe(false);
    expect(canOpenInside('http://localhost:3000/', 'https:')).toBe(true);
    expect(canOpenInside('http://192.168.1.5/', 'http:')).toBe(true);
  });
});

describe('saved projects', () => {
  beforeEach(() => {
    localStorage.clear();
    useProjects.setState({ projects: [] });
  });

  it('adds, edits and removes', () => {
    const base = { name: 'Queue', url: 'https://q.example/', icon: '🔗', description: '', inside: false };
    saveProject(base);
    const [p] = useProjects.getState().projects;
    saveProject({ ...p, name: 'Queuing' });
    expect(useProjects.getState().projects).toEqual([{ ...base, id: p.id, name: 'Queuing' }]);
    expect(JSON.parse(localStorage.getItem('slidecraft.projects')!)).toHaveLength(1);
    removeProject(p.id);
    expect(useProjects.getState().projects).toEqual([]);
  });

  it('ignores damaged or unsafe saved entries', () => {
    const good = { id: '1', name: 'A', url: 'https://a.com/', icon: '', description: '', inside: true };
    const bad = { ...good, id: '2', url: 'javascript:alert(1)' };
    localStorage.setItem('slidecraft.projects', JSON.stringify([good, bad, null, { id: 3 }]));
    window.dispatchEvent(new StorageEvent('storage', { key: 'slidecraft.projects' }));
    expect(useProjects.getState().projects).toEqual([good]);
  });
});
