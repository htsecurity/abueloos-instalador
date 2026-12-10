import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Reads a file of tests/fixtures (real output captured from the test emulator, see its README). */
export function fixture(name: string): string {
  return readFileSync(fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url)), 'utf8')
}
