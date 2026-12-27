import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    env: { VITE_GEMINI_PROXY_URL: '' },
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['*.tsx', 'types.ts', 'services/**/*.ts', 'components/**/*.tsx'],
      thresholds: { statements: 90, lines: 90 },
      reporter: ['text', 'json-summary'],
    },
  },
});
