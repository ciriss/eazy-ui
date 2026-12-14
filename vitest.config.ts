import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * Test runner config for the component studio.
 *
 * Deliberately separate from `vite.config.ts` so `jsdom` + Testing Library
 * run rendered-DOM and helper tests without bundling plugins they do not need.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
    globals: false,
    restoreMocks: true,
    css: false,
  },
});
