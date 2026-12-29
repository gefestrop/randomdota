import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The site is a fully static SPA (no runtime backend), designed for GitHub Pages.
// `base: './'` emits relative asset URLs, so the build works from any sub-path
// (https://<user>.github.io/<repo>/) as well as from a custom domain or localhost.
// Override with VITE_BASE_PATH when an absolute base is required.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const base = env.VITE_BASE_PATH || './';

  return {
    base,
    plugins: [react()],
    server: {
      port: 5173,
    },
    preview: {
      port: 4173,
    },
    build: {
      target: 'es2020',
      sourcemap: false,
      chunkSizeWarningLimit: 900,
    },
  };
});
