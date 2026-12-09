import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const ws = fileURLToPath(new URL('../../../', import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@dc/ui': `${ws}libs/ui/src/index.ts` } },
  server: { port: 4230, proxy: { '/api': { target: 'http://localhost:3360', timeout: 0, proxyTimeout: 0 } } }, // rebuilds can take a while
});
