import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    optimizeDeps: {
      // Pages are lazy-loaded, so Vite would only discover these deps when a page is first
      // opened, re-optimize mid-session and break the in-flight dynamic import
      // ("Failed to fetch dynamically imported module", 504 Outdated Optimize Dep).
      // Pre-bundle them at startup instead.
      entries: ['index.html', 'src/**/*.tsx'],
      include: [
        'three',
        'three/examples/jsm/environments/RoomEnvironment.js',
        'three/examples/jsm/controls/OrbitControls.js',
        'recharts',
        'lucide-react',
        'xlsx',
        'zustand',
        'motion/react',
        '@tanstack/react-table',
      ],
    },
    build: {
      // three.js alone is ~570 kB; it is lazy-loaded only on the 3D latent-space page.
      chunkSizeWarningLimit: 600,
      rolldownOptions: {
        output: {
          // Keep heavy, rarely-changing libraries in their own cacheable chunks.
          advancedChunks: {
            groups: [
              { name: 'vendor-three', test: /node_modules[\\/]three/ },
              { name: 'vendor-charts', test: /node_modules[\\/](recharts|d3-|victory-)/ },
              { name: 'vendor-xlsx', test: /node_modules[\\/]xlsx/ },
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            ],
          },
        },
      },
    },
    server: {
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
