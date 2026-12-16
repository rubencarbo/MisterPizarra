import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Demostración autónoma de la pizarra (se publica como artefacto).
export default defineConfig({
  root: 'demo',
  base: './',
  plugins: [react()],
  build: {
    outDir: '../dist-demo',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
  },
});
