import { defineConfig } from 'vitest/config'

// Unit tests of the wizard UI (pure logic only). The root vitest.config.ts only looks in tests/.
// Run with: pnpm exec vitest run --config src/ui/vitest.config.ts
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/ui/**/*.test.ts', 'src/i18n/**/*.test.ts'],
  },
})
