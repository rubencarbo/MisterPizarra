import { defineConfig } from 'vite';

// Demostración autónoma de la pizarra (se publica como artefacto).
export default defineConfig({
  root: 'demo',
  base: './',
  build: {
    outDir: '../dist-demo',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
  },
});
