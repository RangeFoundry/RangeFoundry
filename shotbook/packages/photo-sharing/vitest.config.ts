import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // an in-memory IndexedDB in place of the browser's, for the list of shared photos
    setupFiles: ['fake-indexeddb/auto'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text-summary', 'lcovonly'],
      thresholds: { statements: 80, branches: 70, functions: 80, lines: 80 },
    },
  },
})
