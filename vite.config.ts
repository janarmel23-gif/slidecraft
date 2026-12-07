/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `base: './'` + hash routing means the build works on GitHub Pages under any repo name.
export default defineConfig({
  base: './',
  plugins: [react()],
  // Only scan this app's page; apps/statistical has its own packages and build.
  optimizeDeps: { entries: ['index.html'] },
  // The editor chunk (TipTap + Moveable) is lazy-loaded, so a larger size is expected there.
  build: { chunkSizeWarningLimit: 900 },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['src/test/setup.ts'],
  },
});
