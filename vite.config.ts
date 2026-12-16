import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base relativa para poder servir la app desde cualquier ruta estática
// (GitHub Pages, un subdirectorio o un servidor local).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
