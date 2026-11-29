import type { Presentation } from '../model/types';

/** Fonts that index.html already loads, plus system fonts that need no download. */
export const BASE_FONTS = ['Inter', 'Montserrat', 'Poppins', 'Playfair Display', 'Roboto Slab', 'Lora', 'Caveat', 'Patrick Hand', 'Fredoka'];
export const SYSTEM_FONTS = ['Arial', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Trebuchet MS', 'Tahoma'];

export type FontCategory = 'Sans' | 'Serif' | 'Display' | 'Handwriting' | 'Kids' | 'Mono';

/** Popular, free Google Fonts (SIL Open Font License / Apache). */
export const GOOGLE_FONTS: { family: string; cat: FontCategory }[] = [
  ...['Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Nunito', 'Nunito Sans', 'Raleway', 'Work Sans', 'Rubik', 'Mulish', 'DM Sans', 'Manrope', 'Outfit', 'Plus Jakarta Sans', 'Figtree', 'Urbanist', 'Lexend', 'Source Sans 3', 'Noto Sans', 'PT Sans', 'Ubuntu', 'Kanit', 'Barlow', 'Josefin Sans', 'Quicksand', 'Cabin', 'Karla', 'Hind', 'Heebo', 'Archivo', 'Space Grotesk', 'Sora', 'Lexend Deca', 'IBM Plex Sans', 'Atkinson Hyperlegible', 'Exo 2', 'Titillium Web', 'Oxygen'].map((family) => ({ family, cat: 'Sans' as const })),
  ...['Playfair Display', 'Merriweather', 'Lora', 'Roboto Slab', 'PT Serif', 'Libre Baskerville', 'EB Garamond', 'Cormorant Garamond', 'Crimson Text', 'Source Serif 4', 'Noto Serif', 'Bitter', 'Zilla Slab', 'Arvo', 'DM Serif Display', 'Abril Fatface', 'Prata', 'Cinzel', 'Spectral', 'Fraunces'].map((family) => ({ family, cat: 'Serif' as const })),
  ...['Bebas Neue', 'Oswald', 'Anton', 'Archivo Black', 'Righteous', 'Alfa Slab One', 'Lobster', 'Bungee', 'Passion One', 'Russo One', 'Black Ops One', 'Permanent Marker', 'Monoton', 'Bowlby One', 'Staatliches', 'Ultra', 'Shrikhand', 'Luckiest Guy', 'Rampart One', 'Press Start 2P'].map((family) => ({ family, cat: 'Display' as const })),
  ...['Caveat', 'Patrick Hand', 'Dancing Script', 'Pacifico', 'Satisfy', 'Great Vibes', 'Shadows Into Light', 'Indie Flower', 'Kalam', 'Amatic SC', 'Gloria Hallelujah', 'Architects Daughter', 'Sacramento', 'Courgette', 'Kaushan Script', 'Handlee', 'Nanum Pen Script', 'Reenie Beanie'].map((family) => ({ family, cat: 'Handwriting' as const })),
  ...['Fredoka', 'Baloo 2', 'Comic Neue', 'Chewy', 'Sniglet', 'Bubblegum Sans', 'Short Stack', 'Schoolbell', 'Andika', 'Gaegu', 'Mali', 'Itim', 'Sour Gummy', 'Coming Soon'].map((family) => ({ family, cat: 'Kids' as const })),
  ...['JetBrains Mono', 'Fira Code', 'Source Code Pro', 'IBM Plex Mono', 'Space Mono', 'Roboto Mono', 'Inconsolata', 'Courier Prime'].map((family) => ({ family, cat: 'Mono' as const })),
];

const fontUrl = (family: string, opts: { text?: string } = {}) => {
  const fam = family.trim().replace(/ /g, '+');
  return opts.text
    ? `https://fonts.googleapis.com/css2?family=${fam}&text=${encodeURIComponent(opts.text)}&display=swap`
    : `https://fonts.googleapis.com/css2?family=${fam}:ital,wght@0,400;0,700;1,400&display=swap`;
};

const loaded = new Set<string>();
const isGoogle = (family: string) => !BASE_FONTS.includes(family) && !SYSTEM_FONTS.includes(family) && /^[A-Za-z0-9 ]{2,40}$/.test(family);

function addLink(href: string) {
  if (typeof document === 'undefined' || document.querySelector(`link[data-font="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.font = href;
  document.head.appendChild(link);
}

/** Load a Google Font (regular, bold, italic) for use on slides. */
export function loadFont(family: string) {
  if (!isGoogle(family) || loaded.has(family)) return;
  loaded.add(family);
  addLink(fontUrl(family));
}

/** Tiny download: just the glyphs needed to show the font's own name in the picker. */
export function loadPreview(family: string) {
  if (!isGoogle(family) || loaded.has(family)) return;
  addLink(fontUrl(family, { text: family }));
}

/** Every font family a deck uses. */
export function deckFonts(deck: Presentation): string[] {
  const found = new Set<string>([deck.theme.fonts.heading, deck.theme.fonts.body]);
  const json = JSON.stringify([deck.slides, deck.layouts, deck.masters]);
  for (const m of json.matchAll(/"fontFamily":"([^"]+)"/g)) found.add(m[1]);
  return [...found].filter(Boolean);
}

/** Make sure the fonts a deck uses are loaded (call when a deck opens). */
export function ensureDeckFonts(deck: Presentation) {
  deckFonts(deck).forEach(loadFont);
}

/** <link> tags for the Google Fonts a deck uses beyond the built-in set (for exported HTML). */
export function deckFontLinks(deck: Presentation): string {
  return deckFonts(deck)
    .filter(isGoogle)
    .map((f) => `<link href="${fontUrl(f)}" rel="stylesheet" />`)
    .join('\n');
}
