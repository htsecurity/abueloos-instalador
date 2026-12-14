/**
 * The ONLY file of the UI that may talk to src/core and src/transports.
 * Screens and hooks depend on the InstallerClient interface, never on the core directly.
 */
import type {
  ApkManifest,
  DeviceInfo,
  DeviceSession,
  InstallMode,
  InstallReport,
  PreflightIssue,
  StepEvent,
  UserCleanupResult,
} from '../core/types'
import { assertPublishableApk, inspectDevice, loadApk, preflight, removeExtraUsers, runInstall } from '../core'
import { InstallerError } from '../core/types'
import { OFFICIAL_APK } from '../core/official-build'
import { connectWebUsb, isWebUsbSupported } from '../transports/webusb'
import { createDemoClient, parseDemoScenario } from './demo-client'

export { createDemoClient } from './demo-client'
export type { DemoScenario } from './demo-client'

export interface LoadedApk {
  readonly manifest: ApkManifest
  readonly bytes: Uint8Array
}

export type ApkProgressHandler = (loadedBytes: number, totalBytes: number) => void

export interface InstallerClient {
  /** False when this browser has no WebUSB (Firefox, Safari, anything on iOS). */
  isSupported(): boolean
  /**
   * Opens the browser's device chooser and connects. Rejects with an InstallerError.
   * The callback fires when the phone is showing "Allow USB debugging?". A client may never call it.
   */
  connect(onWaitingForAuthorization?: () => void): Promise<DeviceSession>
  inspect(session: DeviceSession): Promise<DeviceInfo>
  preflight(info: DeviceInfo, manifest: ApkManifest): readonly PreflightIssue[]
  /** Downloads the APK and its manifest and verifies the checksum. Rejects with an InstallerError. */
  loadApk(onProgress?: ApkProgressHandler): Promise<LoadedApk>
  /** May resolve with `ok: false` or reject with an InstallerError; callers handle both. */
  runInstall(
    session: DeviceSession,
    apk: Uint8Array,
    manifest: ApkManifest,
    onEvent: (event: StepEvent) => void,
    options: { readonly mode: InstallMode },
  ): Promise<InstallReport>
  /**
   * Removes every user but the main one (deletes what is inside them). Only after the person pressed the button
   * that says so. Rejects with an InstallerError if the phone is lost.
   */
  removeExtraUsers(session: DeviceSession): Promise<UserCleanupResult>
}

export interface ClientSelection {
  readonly client: InstallerClient
  /** True when the client simulates a phone. The UI must show the demo banner. */
  readonly isDemo: boolean
  /** True when the real core is driving an emulator through the dev bridge. The UI must say so. */
  readonly isEmulator: boolean
}

/** Site root the page is served from; the core appends "apk/abueloos.apk.json" and "apk/abueloos.apk". */
function siteBaseUrl(): string {
  return new URL('./', document.baseURI).href
}

/**
 * Outside `pnpm dev` only the official signed build is ever downloaded and handed to the wizard: the manifest is
 * checked before the APK is requested (see assertPublishableApk).
 */
function loadPublishableApk(onProgress?: ApkProgressHandler): Promise<LoadedApk> {
  return loadApk(siteBaseUrl(), onProgress, {
    checkManifest: (manifest) => {
      assertPublishableApk(manifest, { isDevBuild: false })
      if (
        manifest.versionName !== OFFICIAL_APK.versionName ||
        manifest.versionCode !== OFFICIAL_APK.versionCode ||
        manifest.sha256.toLowerCase() !== OFFICIAL_APK.sha256 ||
        manifest.size !== OFFICIAL_APK.size
      ) {
        throw new InstallerError('apk_checksum_mismatch', 'Unexpected APK for this release')
      }
    },
  })
}

const coreCalls = {
  inspect: inspectDevice,
  preflight,
  loadApk: loadPublishableApk,
  runInstall,
  removeExtraUsers: (session: DeviceSession) => removeExtraUsers(session),
} satisfies Omit<InstallerClient, 'isSupported' | 'connect'>

/** Real client: WebUSB transport + ADB core. */
export function createRealClient(): InstallerClient {
  return {
    ...coreCalls,
    isSupported: isWebUsbSupported,
    connect: (onWaitingForAuthorization) => connectWebUsb(onWaitingForAuthorization),
  }
}

const DEFAULT_EMULATOR_BRIDGE = 'ws://127.0.0.1:8581'
const LOOPBACK_BRIDGE = /^ws:\/\/(127\.0\.0\.1|localhost):\d{1,5}$/

/**
 * DEV ONLY (never reachable in a production build): the real core driving an Android emulator through
 * tools/dev/ws-bridge.mjs, because WebUSB cannot reach an emulator. Same code path as the real client
 * from the moment the phone is connected.
 */
export function createEmulatorClient(bridgeUrl: string): InstallerClient {
  return {
    ...coreCalls,
    isSupported: () => true,
    connect: async () => {
      const { connectDevBridge } = await import('../transports/ws-bridge')
      return connectDevBridge(bridgeUrl)
    },
  }
}

/**
 * Picks the client from the page URL. Any `?demo` parameter (even empty or unknown) selects the
 * demo, so a mistyped scenario can never reach a real phone. `?emulator` works only under `pnpm dev`.
 */
export function selectClient(search: string): ClientSelection {
  const params = new URLSearchParams(search)
  if (params.has('demo')) {
    const scenario = parseDemoScenario(params.get('demo'))
    return { client: createDemoClient(scenario, { fast: params.has('fast') }), isDemo: true, isEmulator: false }
  }
  if (import.meta.env.DEV && params.has('emulator')) {
    const requested = params.get('emulator') ?? ''
    const bridgeUrl = LOOPBACK_BRIDGE.test(requested) ? requested : DEFAULT_EMULATOR_BRIDGE
    return { client: createEmulatorClient(bridgeUrl), isDemo: false, isEmulator: true }
  }
  return { client: createRealClient(), isDemo: false, isEmulator: false }
}
