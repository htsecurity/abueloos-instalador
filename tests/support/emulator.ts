import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { DeviceSession } from '../../src/core/types'
import { connectTcp } from './tcp-device'

const run = promisify(execFile)

/** The installer's own emulator. Nothing here may ever address another device. */
export const EMULATOR_SERIAL = 'emulator-5580'
export const EMULATOR_ADBD_HOST = '127.0.0.1'
export const EMULATOR_ADBD_PORT = 5581

const RESET_SCRIPT = fileURLToPath(new URL('../../tools/dev/reset-emulator.sh', import.meta.url))
const RESET_TIMEOUT_MS = 280_000
const SETTLE_TIMEOUT_MS = 120_000
const SETTLE_POLL_MS = 2_000
const HOME_HOLDERS = 'cmd role get-role-holders --user 0 android.app.role.HOME'

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Plain `adb -s emulator-5580 ...`: an independent path to cross-check what the installer did. */
export async function adbCli(...args: string[]): Promise<string> {
  const { stdout } = await run('adb', ['-s', EMULATOR_SERIAL, ...args], { maxBuffer: 16 * 1024 * 1024 })
  return stdout
}

export function connectEmulator(): Promise<DeviceSession> {
  return connectTcp(EMULATOR_ADBD_HOST, EMULATOR_ADBD_PORT, EMULATOR_SERIAL)
}

/** A just-booted phone answers adb before its services are up: wait for the package and role services. */
export async function waitUntilSettled(): Promise<void> {
  const deadline = Date.now() + SETTLE_TIMEOUT_MS
  while (Date.now() < deadline) {
    try {
      const android = await adbCli('shell', 'pm path android')
      await adbCli('shell', HOME_HOLDERS)
      if (android.includes('package:')) return
    } catch {
      // adbd, the package manager or the role service is not ready yet.
    }
    await sleep(SETTLE_POLL_MS)
  }
  throw new Error(`${EMULATOR_SERIAL} did not settle after boot`)
}

/** Wipes ONLY emulator-5580 (a device owner can be set once per wipe). Takes about 40 s. */
export async function resetEmulator(): Promise<void> {
  await run('bash', [RESET_SCRIPT], { timeout: RESET_TIMEOUT_MS })
  await waitUntilSettled()
}
