import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const ws = fileURLToPath(new URL('../../../', import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@dc/ui': `${ws}libs/ui/src/index.ts` } },
  server: { port: 4210, proxy: { '/api': 'http://localhost:3340' } },
});
