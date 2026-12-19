import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    exclude: ['tests/end2end.spec.ts', 'node_modules'],
    setupFiles: ['./setup.ts'],
    build:{sourcemap: true},
    deps: {
      inline: ['react-konva', 'konva'] // Important for canvas libraries
    },
    coverage: {
      provider: 'istanbul',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    }
  },
});