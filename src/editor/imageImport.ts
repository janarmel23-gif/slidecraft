import { useEditor } from '../store/editorStore';
import { saveImageAsset, ASSET_PREFIX } from '../storage/assets';
import { createImage } from '../model/factories';

/** Save image files to the uploads library and place them on the current slide. */
export async function addImageFiles(files: File[], at?: { x: number; y: number }) {
  const deck = useEditor.getState().deck;
  if (!deck) return;
  let offset = 0;
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    const rec = await saveImageAsset(file, file.name);
    addImageFromAsset(rec.id, { w: rec.width ?? 800, h: rec.height ?? 600 }, at, offset);
    offset += 30;
  }
}

export function addImageFromAsset(
  assetId: string,
  natural: { w: number; h: number },
  at?: { x: number; y: number },
  offset = 0,
) {
  const deck = useEditor.getState().deck;
  if (!deck) return;
  const el = createImage(`${ASSET_PREFIX}${assetId}`, natural, deck.size);
  if (at) {
    el.x = Math.round(at.x - el.w / 2);
    el.y = Math.round(at.y - el.h / 2);
  }
  el.x += offset;
  el.y += offset;
  useEditor.getState().addElement(el);
}
