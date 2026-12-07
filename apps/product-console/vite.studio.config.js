import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  cacheDir: '.local/studio-vite-cache',
  server: { host: '127.0.0.1', port: 4330, strictPort: true },
  preview: { host: '127.0.0.1', port: 4330, strictPort: true },
  build: { outDir: 'dist-studio', rollupOptions: { input: ['studio.html', 'catalog.html', 'management.html'] } },
});
