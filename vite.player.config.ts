import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Builds the standalone presentation player (one script + one stylesheet) into
 * public/player/, so both `npm run dev` and the production build can inline it into
 * exported .html files.
 */
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'public/player',
    emptyOutDir: true,
    copyPublicDir: false,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 2000,
    lib: {
      entry: 'src/player/main.tsx',
      formats: ['iife'],
      name: 'SlideCraftPlayer',
      fileName: () => 'player.js',
      cssFileName: 'player',
    },
  },
});
