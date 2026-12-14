import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, test } from 'vitest'
import { inspectDevice, parseApkManifest, preflight, removeExtraUsers, runInstall, STEP_ORDER } from '../../src/core'
import type { ApkManifest, DeviceSession, StepEvent } from '../../src/core'
import { connectDevBridge } from '../../src/transports'
import { startBridge, webSocketWithOrigin } from '../support/dev-bridge'
import { adbCli, connectEmulator, EMULATOR_ADBD_PORT, resetEmulator, waitUntilSettled } from '../support/emulator'
import { recordSession } from '../support/recording-session'

/**
 * Real install on the installer's own emulator (emulator-5580), straight over TCP to its adbd.
 * Skipped unless ABUELOOS_E2E=1. Run with `pnpm test:emulator`, which wipes the emulator first:
 * the suite must start on a fresh phone, and it leaves the phone provisioned.
 */
const ENABLED = process.env.ABUELOOS_E2E === '1'
const PACKAGE = 'org.abueloos.os'
const APK_FILE = fileURLToPath(new URL('../../public/apk/abueloos.apk', import.meta.url))
const MANIFEST_FILE = fileURLToPath(new URL('../../public/apk/abueloos.apk.json', import.meta.url))
const LOG_DIR = fileURLToPath(new URL('../../test-results/', import.meta.url))
const TEST_TIMEOUT_MS = 300_000
const BRIDGE_PORT = 8591

async function loadRealApk(): Promise<{ manifest: ApkManifest; bytes: Uint8Array }> {
  const manifest = parseApkManifest(JSON.parse(await readFile(MANIFEST_FILE, 'utf8')))
  return { manifest, bytes: new Uint8Array(await readFile(APK_FILE)) }
}

async function saveLog(name: string, events: readonly StepEvent[]): Promise<void> {
  const lines = events.map((event) => `[${event.stepId}] ${event.status}${event.logLine ? ` ${event.logLine}` : ''}`)
  await mkdir(LOG_DIR, { recursive: true })
  await writeFile(`${LOG_DIR}${name}.log`, `${lines.join('\n')}\n`)
}

/** Independent of the installer's transport and parsers: plain adb and a literal match. */
async function cliDeviceOwnerLine(): Promise<string> {
  const dump = await adbCli('shell', 'dumpsys', 'device_policy')
  const lines = dump.split(/\r?\n/)
  const header = lines.findIndex((line) => line.trim() === 'Device Owner:')
  return header === -1 ? '' : (lines[header + 1] ?? '').trim()
}

async function cliHomeHolders(): Promise<string> {
  return (await adbCli('shell', 'cmd', 'role', 'get-role-holders', '--user', '0', 'android.app.role.HOME')).trim()
}

/** API level of the emulator under test. Default: the Android 14 AVD. Set ABUELOOS_E2E_SDK=37 for the Android 17 one. */
const EXPECTED_SDK = Number(process.env.ABUELOOS_E2E_SDK ?? 34)

describe.skipIf(!ENABLED)('install on emulator-5580', () => {
  let session: DeviceSession | undefined

  afterEach(async () => {
    await session?.close()
    session = undefined
  })

  test(
    'preflight blocks a fresh phone that has a second user, and runInstall refuses it',
    async () => {
      await waitUntilSettled()
      const { manifest, bytes } = await loadRealApk()
      session = await connectEmulator()
      const fresh = await inspectDevice(session)
      expect(fresh.deviceOwnerPackage, 'the suite must start on a wiped emulator').toBeNull()
      expect(fresh.userCount).toBe(1)
      expect(preflight(fresh, manifest).filter((issue) => issue.severity === 'block')).toEqual([])

      await adbCli('shell', 'pm', 'create-user', 'test')
      const recorded = recordSession(session)
      const info = await inspectDevice(recorded.session)
      const report = await runInstall(recorded.session, bytes, manifest, () => undefined, { mode: 'provision' })

      expect(info.userCount).toBe(2)
      expect(preflight(info, manifest)).toContainEqual({ code: 'extra_users', severity: 'block', value: '2' })
      expect(report.ok).toBe(false)
      expect(report.error?.code).toBe('preflight_blocked')
      expect(recorded.installs()).toBe(0)
      expect(recorded.commands.some((command) => command.includes('set-device-owner'))).toBe(false)

      await session.close()
      session = undefined
      await resetEmulator()
    },
    TEST_TIMEOUT_MS,
  )

  test(
    'provisions a fresh phone: device owner and HOME role end up with AbueloOS',
    async () => {
      const { manifest, bytes } = await loadRealApk()
      session = await connectEmulator()
      const before = await inspectDevice(session)
      expect(before).toMatchObject({ sdk: EXPECTED_SDK, accountCount: 0, userCount: 1, deviceOwnerPackage: null })
      expect(before.abueloosInstalled).toBe(false)
      expect(preflight(before, manifest).filter((issue) => issue.severity === 'block')).toEqual([])

      const events: StepEvent[] = []
      const recorded = recordSession(session)
      const report = await runInstall(recorded.session, bytes, manifest, (event) => events.push(event), { mode: 'provision' })
      await saveLog('emulator-install-fresh', events)

      expect(report.error).toBeUndefined()
      expect(report.ok).toBe(true)
      expect(report.deviceOwnerConfirmed).toBe(true)
      expect(report.homeRoleConfirmed).toBe(true)
      expect(report.device.deviceOwnerPackage).toBe(PACKAGE)
      expect(report.device.abueloosInstalled).toBe(true)
      for (const stepId of STEP_ORDER) {
        expect(['ok', 'warn'], `step ${stepId}`).toContain(report.steps[stepId])
        expect(events.some((event) => event.stepId === stepId && event.status === 'running')).toBe(true)
      }
      expect(report.steps).toMatchObject({ install_apk: 'ok', device_owner: 'ok', roles: 'ok', launch: 'ok', verify: 'ok' })
      expect(events.some((event) => event.stepId === 'install_apk' && event.progress === 1)).toBe(true)
      expect(recorded.commands.filter((command) => command.includes('set-device-owner')).length).toBeGreaterThanOrEqual(1)

      // Cross-check with plain adb, not through the installer.
      expect(await cliDeviceOwnerLine()).toBe(`admin=ComponentInfo{${PACKAGE}/${PACKAGE}.AbueloDeviceAdminReceiver}`)
      expect(await cliHomeHolders()).toBe(PACKAGE)
    },
    TEST_TIMEOUT_MS,
  )

  test(
    'already provisioned phone: the install succeeds again without calling set-device-owner',
    async () => {
      const { manifest, bytes } = await loadRealApk()
      session = await connectEmulator()
      const before = await inspectDevice(session)
      expect(before.deviceOwnerPackage, 'this test runs after the fresh install').toBe(PACKAGE)
      expect(preflight(before, manifest)).toContainEqual({ code: 'already_provisioned', severity: 'info', value: PACKAGE })
      expect(preflight(before, manifest).filter((issue) => issue.severity === 'block')).toEqual([])

      const events: StepEvent[] = []
      const recorded = recordSession(session)
      const report = await runInstall(recorded.session, bytes, manifest, (event) => events.push(event), { mode: 'provision' })
      await saveLog('emulator-install-again', events)

      expect(report.error).toBeUndefined()
      expect(report.ok).toBe(true)
      expect(report.steps.device_owner).toBe('ok')
      expect(report.deviceOwnerConfirmed).toBe(true)
      expect(report.homeRoleConfirmed).toBe(true)
      expect(recorded.installs()).toBe(1)
      expect(recorded.commands.some((command) => command.includes('set-device-owner'))).toBe(false)
      expect(recorded.commands).toContain(`am start -n ${PACKAGE}/.HomeActivity`)
      expect(await cliHomeHolders()).toBe(PACKAGE)
    },
    TEST_TIMEOUT_MS,
  )

  test(
    'dev bridge: the browser transport inspects and installs through ws-bridge.mjs, and foreign origins are refused',
    async () => {
      const bridge = await startBridge(BRIDGE_PORT, EMULATOR_ADBD_PORT)
      try {
        session = await connectDevBridge(bridge.url, { createWebSocket: webSocketWithOrigin('http://localhost:5173') })
        const info = await inspectDevice(session)
        expect(info).toMatchObject({ sdk: EXPECTED_SDK, deviceOwnerPackage: PACKAGE, abueloosInstalled: true })
        expect(info.serial).not.toBe('')

        // The next stage installs through this bridge: prove a full write path (APK stream included) over it.
        const { manifest, bytes } = await loadRealApk()
        const events: StepEvent[] = []
        const recorded = recordSession(session)
        const report = await runInstall(recorded.session, bytes, manifest, (event) => events.push(event), { mode: 'provision' })
        await saveLog('emulator-install-bridge', events)
        expect(report.error).toBeUndefined()
        expect(report.ok).toBe(true)
        expect(recorded.installs()).toBe(1)
        expect(events.some((event) => event.stepId === 'install_apk' && event.progress === 1)).toBe(true)
        expect(recorded.commands.some((command) => command.includes('set-device-owner'))).toBe(false)

        for (const origin of ['http://localhost.evil.example', 'https://example.com', 'http://127.0.0.1.evil.example:5173', undefined]) {
          await expect(
            connectDevBridge(bridge.url, { createWebSocket: webSocketWithOrigin(origin) }),
            `origin ${String(origin)}`,
          ).rejects.toMatchObject({ code: 'connection_lost' })
        }
      } finally {
        await session?.close()
        session = undefined
        await bridge.stop()
      }
    },
    TEST_TIMEOUT_MS,
  )

  test(
    'issue #10: a clone profile and a second user are removed from the page, then the install succeeds',
    async () => {
      await resetEmulator()
      await waitUntilSettled()
      const { manifest, bytes } = await loadRealApk()
      await adbCli('shell', 'pm', 'create-user', '--profileOf', '0', '--user-type', 'android.os.usertype.profile.CLONE', 'clone')
      await adbCli('shell', 'pm', 'create-user', 'test')
      session = await connectEmulator()

      const before = await inspectDevice(session)
      expect(before.userCount).toBe(3)
      expect(before.extraUsers.map((user) => user.type)).toEqual(['profile.CLONE', 'full.SECONDARY'])
      expect(preflight(before, manifest)).toContainEqual({ code: 'extra_users', severity: 'block', value: '3' })

      await adbCli('install', '-r', APK_FILE)
      // What the phone in issue #10 did: dpm refuses for "several users" (here run by hand, the installer's preflight stops first).
      const refusal = await adbCli('shell', 'dpm', 'set-device-owner', manifest.adminReceiver).catch((error: unknown) => String(error))
      expect(refusal).toMatch(/already several users/)

      const cleanup = await removeExtraUsers(session)
      expect(cleanup.removed.map((user) => user.type)).toEqual(['profile.CLONE', 'full.SECONDARY'])
      expect(cleanup.remaining).toEqual([])
      expect(cleanup.probedHidden).toBe(false)
      expect((await adbCli('shell', 'pm', 'list', 'users')).match(/UserInfo\{/g)).toHaveLength(1)

      const events: StepEvent[] = []
      const report = await runInstall(session, bytes, manifest, (event) => events.push(event), { mode: 'provision' })
      await saveLog('emulator-install-after-user-cleanup', events)
      expect(report.error).toBeUndefined()
      expect(report.ok).toBe(true)
      expect(report.deviceOwnerConfirmed).toBe(true)
      expect(await cliDeviceOwnerLine()).toBe(`admin=ComponentInfo{${PACKAGE}/${PACKAGE}.AbueloDeviceAdminReceiver}`)
    },
    TEST_TIMEOUT_MS,
  )
})
