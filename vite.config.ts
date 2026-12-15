/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `base: './'` : le build doit fonctionner depuis n'importe quel sous-chemin (artifact, hébergement statique).
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  css: {
    modules: { localsConvention: 'camelCaseOnly' },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 400,
    rollupOptions: {
      output: {
        // Bibliothèques stables dans leurs propres fichiers (cache navigateur, chargement parallèle).
        // marked + DOMPurify ne sont demandés que par la fenêtre de carte et « À propos ».
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(marked|dompurify)\//.test(id)) return 'vendor-markdown';
          if (/node_modules\/date-fns\//.test(id)) return 'vendor-date-fns';
          if (/node_modules\/@dnd-kit\//.test(id)) return 'vendor-dnd-kit';
          if (/node_modules\/(react|react-dom|scheduler|zustand|immer|use-sync-external-store)\//.test(id)) return 'vendor-react';
          return undefined;
        },
      },
    },
  },
  server: { port: 5173, strictPort: false },
  preview: { port: 4173, strictPort: false },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
