import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/* `npm run build`       → dist/       hashed files, for a web server
   `npm run build:card`  → dist-card/  one self-contained HTML file that opens from disk, the way a card is sent */
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'card' ? [viteSingleFile({ removeViteModuleLoader: true })] : [],
  build: {
    outDir: mode === 'card' ? 'dist-card' : 'dist',
    target: 'es2022',
    chunkSizeWarningLimit: 4000
  },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 }
}));
