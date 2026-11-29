/**
 * Stock photo search. Openverse needs no key (openly licensed images); Pexels and Unsplash
 * use the person's own free API keys, stored only in this browser.
 */
export type Provider = 'openverse' | 'pexels' | 'unsplash';

export interface StockPhoto {
  id: string;
  provider: Provider;
  thumb: string;
  /** Large enough for a full slide. */
  full: string;
  /** Fallback when `full` can't be downloaded (CORS). */
  alt?: string;
  width: number;
  height: number;
  author: string;
  /** Page to credit / link back to. */
  link: string;
  license: string;
  /** Unsplash asks apps to ping this when a photo is used. */
  trackUrl?: string;
}

const KEYS = { pexels: 'slidecraft.pexelsKey', unsplash: 'slidecraft.unsplashKey' } as const;

export function getStockKey(p: 'pexels' | 'unsplash'): string {
  try {
    return localStorage.getItem(KEYS[p]) ?? '';
  } catch {
    return '';
  }
}
export function setStockKey(p: 'pexels' | 'unsplash', key: string) {
  try {
    if (key.trim()) localStorage.setItem(KEYS[p], key.trim());
    else localStorage.removeItem(KEYS[p]);
  } catch {
    /* storage blocked */
  }
}

async function getJson(url: string, headers: Record<string, string> = {}, signal?: AbortSignal) {
  const res = await fetch(url, { headers, signal });
  if (res.status === 401 || res.status === 403) throw new Error('The API key was rejected. Check it and try again.');
  if (res.status === 429) throw new Error('Too many searches. Wait a minute and try again.');
  if (!res.ok) throw new Error(`Search failed (${res.status}).`);
  return res.json();
}

interface OpenverseResult { id: string; url: string; thumbnail: string; width?: number; height?: number; creator?: string; foreign_landing_url: string; license: string; license_version?: string; title?: string }
interface PexelsPhoto { id: number; width: number; height: number; photographer: string; url: string; alt?: string; src: { medium: string; large2x: string; large: string } }
interface UnsplashPhoto { id: string; width: number; height: number; alt_description?: string; urls: { small: string; regular: string; full: string }; user: { name: string; links: { html: string } }; links: { html: string; download_location: string } }

export async function searchPhotos(provider: Provider, query: string, page = 1, signal?: AbortSignal): Promise<{ photos: StockPhoto[]; more: boolean }> {
  const q = encodeURIComponent(query.trim());
  if (!q) return { photos: [], more: false };
  if (provider === 'pexels') {
    const key = getStockKey('pexels');
    if (!key) throw new Error('Add your free Pexels API key first.');
    const data = (await getJson(`https://api.pexels.com/v1/search?query=${q}&per_page=24&page=${page}`, { Authorization: key }, signal)) as { photos: PexelsPhoto[]; next_page?: string };
    return {
      photos: data.photos.map((p) => ({ id: `pexels-${p.id}`, provider, thumb: p.src.medium, full: p.src.large2x, alt: p.src.large, width: p.width, height: p.height, author: p.photographer, link: p.url, license: 'Pexels License' })),
      more: !!data.next_page,
    };
  }
  if (provider === 'unsplash') {
    const key = getStockKey('unsplash');
    if (!key) throw new Error('Add your free Unsplash access key first.');
    const data = (await getJson(`https://api.unsplash.com/search/photos?query=${q}&per_page=24&page=${page}`, { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' }, signal)) as { results: UnsplashPhoto[]; total_pages: number };
    return {
      photos: data.results.map((p) => ({ id: `unsplash-${p.id}`, provider, thumb: p.urls.small, full: p.urls.regular, width: p.width, height: p.height, author: p.user.name, link: `${p.links.html}?utm_source=slidecraft&utm_medium=referral`, license: 'Unsplash License', trackUrl: p.links.download_location })),
      more: page < data.total_pages,
    };
  }
  const data = (await getJson(`https://api.openverse.org/v1/images/?q=${q}&page_size=20&page=${page}&mature=false`, {}, signal)) as { results: OpenverseResult[]; page_count: number };
  return {
    photos: data.results.map((r) => ({
      id: `openverse-${r.id}`,
      provider,
      thumb: `https://api.openverse.org/v1/images/${r.id}/thumb/`,
      full: r.url,
      alt: `https://api.openverse.org/v1/images/${r.id}/thumb/?full_size=true`,
      width: r.width ?? 1200,
      height: r.height ?? 800,
      author: r.creator || 'Unknown',
      link: r.foreign_landing_url,
      license: `CC ${r.license.toUpperCase()}${r.license_version ? ` ${r.license_version}` : ''}`.replace('CC PDM', 'Public domain').replace('CC CC0', 'CC0'),
    })),
    more: page < data.page_count,
  };
}

/** Download the picture so it is stored with the deck (works offline, exports cleanly). */
export async function downloadPhoto(p: StockPhoto): Promise<Blob> {
  if (p.trackUrl) {
    const key = getStockKey('unsplash');
    void fetch(`${p.trackUrl}${p.trackUrl.includes('?') ? '&' : '?'}client_id=${encodeURIComponent(key)}`).catch(() => undefined);
  }
  // Openverse originals live on many hosts (often without CORS, sometimes huge): use
  // Openverse's own resizing proxy first, the original only as a fallback.
  const sources = p.provider === 'openverse' ? [p.alt, p.full] : [p.full, p.alt];
  for (const url of sources.filter(Boolean) as string[]) {
    try {
      const res = await fetch(url, { mode: 'cors', signal: AbortSignal.timeout(20000) });
      if (!res.ok) continue;
      const blob = await res.blob();
      if (blob.type.startsWith('image/')) return blob;
    } catch {
      /* try the next source */
    }
  }
  throw new Error('This picture could not be downloaded. Try another one.');
}

export const creditText = (p: StockPhoto) =>
  `Photo: ${p.author} · ${p.provider === 'openverse' ? p.license : p.provider === 'pexels' ? 'Pexels' : 'Unsplash'}`;
