/**
 * Builds apps/statistical into public/statistical/, so SlideCraft can open it as one of its tools.
 * It is a separate app (own packages, own React), installed here on first use.
 *   --if-missing   skip when it is already built (used by `npm run dev`)
 */
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'apps', 'statistical');

if (process.argv.includes('--if-missing') && existsSync(join(root, 'public', 'statistical', 'index.html'))) process.exit(0);

const run = (command) => execSync(command, { cwd: app, stdio: 'inherit' });
try {
  // npm writes this file last, so an interrupted install is done again.
  if (!existsSync(join(app, 'node_modules', '.package-lock.json'))) run('npm ci --no-audit --no-fund');
  run('npm run build -- --outDir ../../public/statistical --emptyOutDir --logLevel warn');
} catch {
  console.error('The Statistical app could not be built.');
  process.exit(1);
}
