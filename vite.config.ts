import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    rolldownOptions: {
      output: {
        // The 2D page (React, store, seat map) ships first; the 3D scene loads lazily.
        // three.js gets its own long-lived chunk so app updates don't re-download it.
        codeSplitting: {
          // Otherwise the r3f group drags React and the scheduler in, and the first load waits for 3D.
          includeDependenciesRecursively: false,
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 2 },
            { name: 'r3f', test: /node_modules[\\/](@react-three|react-reconciler|its-fine|suspend-react|react-use-measure|gsap)[\\/]/, priority: 1 },
          ],
        },
      },
    },
    // R3F registers the whole three.js namespace, so it can't be tree-shaken below ~1 MB minified.
    chunkSizeWarningLimit: 1200,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
} as Parameters<typeof defineConfig>[0]);
