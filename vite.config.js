import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds one self-contained index.html (dist/index.html), so the game can still be
// dropped into a Claude artifact or any static host. Not minified, to keep it debuggable.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { minify: false, target: 'es2020' },
});
