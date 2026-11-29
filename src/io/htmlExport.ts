import { db } from '../storage/db';
import { ASSET_PREFIX } from '../storage/assets';
import type { Presentation } from '../model/types';
import { blobToDataUrl, collectAssetIds } from './projectFile';
import { deckFontLinks } from '../fonts/googleFonts';

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Text placed inside <script> must never contain "</script". */
const scriptSafe = (s: string) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\u0021--');

const FONTS =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:wght@400;700;800&family=Playfair+Display:wght@400;700&family=Poppins:wght@400;600;700&family=Roboto+Slab:wght@400;700&family=Lora:wght@400;700&family=Caveat:wght@600;700&family=Patrick+Hand&family=Fredoka:wght@400;600;700&display=swap';

/** Replace every "asset:<id>" reference with the picture's data URL, so the file stands alone. */
export async function inlineAssets(deck: Presentation): Promise<Presentation> {
  let json = JSON.stringify(deck);
  for (const id of collectAssetIds(deck)) {
    const rec = await db.assets.get(id);
    if (!rec) continue;
    json = json.split(`"${ASSET_PREFIX}${id}"`).join(JSON.stringify(await blobToDataUrl(rec.blob)));
  }
  return JSON.parse(json) as Presentation;
}

export function buildPlayerHtml(deck: Presentation, playerJs: string, playerCss: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="generator" content="SlideCraft" />
<title>${escapeHtml(deck.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="${FONTS}" rel="stylesheet" />
${deckFontLinks(deck)}
<style>${playerCss.replace(/<\/style/gi, '<\\/style')}</style>
</head>
<body>
<div id="root"></div>
<script type="application/json" id="slidecraft-deck">${scriptSafe(JSON.stringify(deck))}</script>
<script>${scriptSafe(playerJs)}</script>
</body>
</html>
`;
}

/** A single .html file that plays the presentation (animations and transitions included). */
export async function exportHtmlPlayer(deck: Presentation): Promise<Blob> {
  const base = new URL('player/', document.baseURI);
  const get = async (name: string) => {
    const res = await fetch(new URL(name, base));
    if (!res.ok) throw new Error('The presentation player is missing. Run "npm run build:player" and try again.');
    return res.text();
  };
  const [js, css, inlined] = await Promise.all([get('player.js'), get('player.css'), inlineAssets(deck)]);
  // Only what the viewer needs: no Drive links or version metadata.
  const clean: Presentation = { ...inlined, drive: undefined };
  return new Blob([buildPlayerHtml(clean, js, css)], { type: 'text/html' });
}
