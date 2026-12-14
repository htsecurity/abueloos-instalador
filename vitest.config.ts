import { defineConfig } from 'vitest/config'

// Unit tests for the ADB core and transports. The emulator suite lives in tests/emulator and skips itself
// unless ABUELOOS_E2E=1 (see `pnpm test:emulator`).
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    testTimeout: 15_000,
  },
})
