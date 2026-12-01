/**
 * Copies the Statistical Report Workspace into apps/statistical so it ships with SlideCraft.
 * Run it again after changing the original:  npm run sync:statistical
 * Another location:                          npm run sync:statistical -- "E:\Statistical"
 *
 * The original folder is only read, never changed.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(process.argv[2] ?? 'D:/Statistical');
const target = join(root, 'apps', 'statistical');

if (!existsSync(join(source, 'src', 'main.tsx'))) {
  console.error(`No Statistical project found in ${source}`);
  process.exit(1);
}
if (source === resolve(target)) {
  console.error('The source folder is apps/statistical itself.');
  process.exit(1);
}

/** Small changes the copy needs to run inside SlideCraft. Checked before anything is replaced. */
const PATCHES = [
  {
    file: 'src/main.tsx',
    why: 'allow SlideCraft (same website) to show it; other websites are still refused',
    from: `// Other websites may not embed this site, which prevents hidden-click attacks.
if (window.top === window.self) {`,
    to: `// Other websites may not embed this site, which prevents hidden-click attacks.
// Pages of this same website (SlideCraft) may.
function mayRun(): boolean {
  if (window.top === window.self) return true;
  try {
    return window.top?.location.origin === location.origin;
  } catch {
    return false;
  }
}
if (mayRun()) {`,
  },
  {
    file: 'public/sw.js',
    why: "delete only this app's old caches, not SlideCraft's downloaded AI models",
    from: `keys.filter((k) => k !== CACHE)`,
    to: `keys.filter((k) => k.startsWith('srw-') && k !== CACHE)`,
  },
];

const read = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const patched = PATCHES.map((p) => {
  const text = read(join(source, p.file));
  if (!text.includes(p.from)) {
    console.error(`${p.file} has changed, so this step could not be applied: ${p.why}.\nUpdate PATCHES in scripts/sync-statistical.mjs. Nothing was copied.`);
    process.exit(1);
  }
  return { file: p.file, text: text.replace(p.from, p.to) };
});

const SKIP = new Set(['node_modules', 'dist', 'coverage', '.git', '.github', '.claude', 'public/ocr']);
const skipped = (path) => SKIP.has(relative(source, path).split(sep).join('/'));

// Remove files deleted from the original, but keep the installed packages.
mkdirSync(target, { recursive: true });
for (const name of readdirSync(target)) if (name !== 'node_modules') rmSync(join(target, name), { recursive: true });
cpSync(source, target, { recursive: true, filter: (path) => !skipped(path) && !/\.(log|local)$/.test(path) });
for (const p of patched) writeFileSync(join(target, p.file), p.text);

console.log(`Copied ${source} to apps/statistical. Run "npm run build:statistical" to rebuild it.`);
