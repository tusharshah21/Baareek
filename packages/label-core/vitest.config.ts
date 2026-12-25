import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.{ts,mjs}'],
    allowOnly: false,
    coverage: { provider: 'v8', include: ['src/**/*.ts'], thresholds: { branches: 100 } },
  },
});
