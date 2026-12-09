import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{comun,emisor,aplicacion}/**/*.test.{ts,tsx}'],
  },
});
