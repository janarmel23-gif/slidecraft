import { useEffect, useState } from 'react';
import { db, type AssetRecord } from './db';
import { uid } from '../model/factories';

const urlCache = new Map<string, string>();

export const ASSET_PREFIX = 'asset:';
export const isAssetSrc = (src: string) => src.startsWith(ASSET_PREFIX);

/** Turn 'asset:<id>' into an object URL. Other URLs pass through unchanged. */
export async function resolveAsset(src: string): Promise<string> {
  if (!isAssetSrc(src)) return src;
  const id = src.slice(ASSET_PREFIX.length);
  const cached = urlCache.get(id);
  if (cached) return cached;
  const rec = await db.assets.get(id);
  if (!rec) throw new Error(`Missing asset ${id}`);
  const url = URL.createObjectURL(rec.blob);
  urlCache.set(id, url);
  return url;
}

export function useAssetUrl(src: string): string | undefined {
  const [url, setUrl] = useState<string | undefined>(() =>
    isAssetSrc(src) ? urlCache.get(src.slice(ASSET_PREFIX.length)) : src,
  );
  useEffect(() => {
    let alive = true;
    resolveAsset(src)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setUrl(undefined));
    return () => {
      alive = false;
    };
  }, [src]);
  return url;
}

export function imageSize(blob: Blob): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      resolve({ w: img.naturalWidth || 800, h: img.naturalHeight || 600 });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image'));
    };
    img.src = url;
  });
}

/** Store an uploaded image in IndexedDB. Returns its 'asset:<id>' src and pixel size. */
export async function saveImageAsset(file: Blob, name = 'image'): Promise<AssetRecord> {
  const { w, h } = await imageSize(file);
  const rec: AssetRecord = {
    id: uid(),
    blob: file,
    name,
    type: file.type || 'image/png',
    width: w,
    height: h,
    createdAt: Date.now(),
  };
  await db.assets.put(rec);
  return rec;
}
