import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Resolved from this config file's own URL so no Node type deps are needed.
// `pathname` percent-encodes characters such as spaces, so it must be decoded
// before it can be used as a filesystem path.
const srcDir = decodeURIComponent(new URL('./src', import.meta.url).pathname);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': srcDir,
    },
  },
  server: {
    port: 5173,
    open: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
