import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  const portalSdk = (process.env.VITE_PORTAL_SDK ?? '').trim().toLowerCase();

  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'portal-sdk-injector',
        transformIndexHtml(html: string) {
          if (portalSdk === 'poki') {
            return [
              {
                tag: 'script',
                attrs: { src: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js' },
                injectTo: 'head',
              },
            ];
          }
          if (portalSdk === 'crazygames') {
            return [
              {
                tag: 'script',
                attrs: { src: 'https://sdk.crazygames.com/crazygames-sdk-v3.js' },
                injectTo: 'head',
              },
            ];
          }
          return html;
        },
      },
    ],
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/three')) {
              return 'vendor-three';
            }
            if (
              id.includes('node_modules/socket.io-client') ||
              id.includes('node_modules/engine.io-client')
            ) {
              return 'vendor-socket';
            }
            if (
              id.includes('node_modules/react') ||
              id.includes('node_modules/react-dom')
            ) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname ?? process.cwd(), '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
