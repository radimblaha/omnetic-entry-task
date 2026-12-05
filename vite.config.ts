import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins: ['babel-plugin-react-compiler'],
      },
    }),
    tailwindcss(),
  ],
  server: {
    proxy: {
      // The API (nginx of the backend) behind the dev server, so the browser sees one origin
      // (ADR-018, ADR-028). No `changeOrigin`: its default is false and it "changes the origin of
      // the host header to the target URL" (https://github.com/http-party/node-http-proxy#options).
      // Symfony must see `Host: localhost:5173` to accept the frontend's `Origin` (docs/plan.md).
      '/api': {
        target: 'http://localhost:8000',
      },
    },
  },
  build: {
    outDir: 'build',
  },
});
