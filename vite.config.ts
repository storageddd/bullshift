import { defineConfig } from 'vite';

// base: './' — чтобы сборка работала из любой папки (itch.io грузит игру не из корня домена)
export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
});
