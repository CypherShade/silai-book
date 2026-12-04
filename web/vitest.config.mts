// Vitest: "@/" alias like tsconfig, and "server-only" stubbed so services can be tested [A]
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // The real package throws when imported outside a React Server Component.
      'server-only': fileURLToPath(new URL('./tests/server-only-stub.ts', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Placeholders so env() validates. Tests mock the services and never touch a database.
    env: {
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
      JWT_SECRET: 'vitest-only-secret-at-least-32-characters',
      JWT_EXPIRES_IN: '1h',
      APP_ORIGIN: 'http://localhost:3000',
      STATUS_BASE_URL: 'http://localhost:4002',
    },
  },
});
