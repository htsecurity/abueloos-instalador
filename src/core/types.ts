/**
 * Contract between the ADB core (transport-agnostic) and the wizard UI.
 * The core never imports from src/ui, and the UI only talks to a phone through these types.
 */

export interface ShellResult {
  readonly stdout: string
  readonly stderr: string
  readonly exitCode: number
}

/** One connected phone. Implemented by WebUSB (production) and by TCP / WebSocket (tests and dev). */
export interface DeviceSession {
  readonly serial: string
  /** Runs one `adb shell` command and waits for it to end. Never throws for a non-zero exit code. */
  shell(command: string): Promise<ShellResult>
  /** Same as `adb install -r`. Rejects with an InstallerError if the package manager refuses the APK. */
  installApk(apk: Uint8Array, onProgress?: (sentBytes: number, totalBytes: number) => void): Promise<void>
  close(): Promise<void>
}

export type ConnectErrorCode =
  | 'unsupported_browser' // no WebUSB (Firefox, Safari, iOS)
  | 'no_device_selected' // the person closed the browser's device chooser
  | 'device_busy' // another program holds the USB interface (usually an adb server on this computer)
  // the operating system refused to open the phone: missing Windows driver, missing Linux permission,
  // or Android's own USB dialog declined (Chrome on another phone)
  | 'usb_access_denied'
  | 'unauthorized' // "Allow USB debugging?" was not accepted on the phone
  | 'connection_lost'
  | 'unknown'

export type InstallerErrorCode =
  | ConnectErrorCode
  | 'apk_download_failed'
  | 'apk_checksum_mismatch'
  | 'apk_unofficial_build' // a published (non-dev) page was built with an APK that is not the official signed build
  | 'apk_install_failed'
  // the phone already has an AbueloOS this page cannot replace (signed with another key, or a newer build)
  | 'apk_incompatible_existing'
  | 'device_owner_failed'
  | 'preflight_blocked'

/**
 * Why `dpm set-device-owner` (or the check after it) failed. The UI picks its explanation by this value.
 * `shell_restricted`: the phone's maker does not let USB debugging manage device admins (MIUI / HyperOS toggle).
 * `account_check_not_ready`: dpm kept blaming accounts while the phone listed none (just-booted phone).
 */
export type DeviceOwnerFailureReason =
  | 'has_accounts'
  | 'extra_users'
  | 'already_has_owner'
  | 'unknown_admin'
  | 'shell_restricted'
  | 'account_check_not_ready'
  | 'other'

export class InstallerError extends Error {
  readonly code: InstallerErrorCode
  /** Raw technical detail (adb output). Shown only inside "technical details", never as the headline. */
  readonly detail: string
  /** Set only with `device_owner_failed`. */
  readonly reason?: DeviceOwnerFailureReason

  constructor(code: InstallerErrorCode, detail = '', reason?: DeviceOwnerFailureReason) {
    super(detail ? `${code}: ${detail}` : code)
    this.name = 'InstallerError'
    this.code = code
    this.detail = detail
    this.reason = reason
  }
}

/** One Android user or profile, as the phone lists it. */
export interface AndroidUser {
  readonly id: number
  /** Name the phone gives it ("Owner", "work", "clone"…), or null when it has none. */
  readonly name: string | null
  /** Android user type without its prefix, e.g. "profile.CLONE", "full.SECONDARY". Only `dumpsys user` tells it. */
  readonly type: string | null
}

/** What removeExtraUsers did. Nothing here is personal: ids, names the phone gives and Android user types. */
export interface UserCleanupResult {
  /** Users that were listed (or probed) and are gone now. */
  readonly removed: readonly AndroidUser[]
  /** Extra users still on the phone afterwards (the phone refused, or Android kept them). */
  readonly remaining: readonly AndroidUser[]
  /** True when the phone listed no extra user and the hidden clone-apps user (999) was tried blindly. */
  readonly probedHidden: boolean
  /** Technical lines for the log (command + short output). */
  readonly logLines: readonly string[]
}

export interface DeviceInfo {
  readonly serial: string
  readonly manufacturer: string
  readonly model: string
  /** Android version as shown to people, e.g. "14". */
  readonly androidRelease: string
  /** API level, e.g. 34. AbueloOS needs 28 or higher. */
  readonly sdk: number
  /** Accounts on the phone (Google or any other). Device owner needs exactly 0. */
  readonly accountCount: number
  /** Package name of the current device owner, or null. */
  readonly deviceOwnerPackage: string | null
  /** Android users on the phone (owner, guests, work profiles, clone apps). Device owner needs exactly 1. */
  readonly userCount: number
  /** Every user except the main one (id 0), from `pm list users` and `dumpsys user` together. */
  readonly extraUsers: readonly AndroidUser[]
  /** 0-100, or null when the phone does not report it. */
  readonly batteryPercent: number | null
  readonly abueloosInstalled: boolean
}

export type PreflightCode =
  | 'android_too_old'
  | 'has_accounts'
  | 'other_device_owner'
  | 'extra_users'
  | 'already_provisioned'
  | 'low_battery'

export interface PreflightIssue {
  readonly code: PreflightCode
  /** 'block' stops the install. 'warn' lets the person continue. 'info' is good news (already done). */
  readonly severity: 'block' | 'warn' | 'info'
  /** Raw value behind the issue (e.g. "3" accounts, "27" sdk). The UI turns the code into a sentence. */
  readonly value: string
}

/** Steps mirror scripts/provision_phone.sh of htsecurity/movil-abuelos, in the same order. */
export type StepId =
  | 'download_apk'
  | 'install_apk'
  | 'device_owner'
  | 'three_button_nav'
  | 'roles'
  | 'special_permissions'
  | 'system_settings'
  | 'mute_factory_notifications'
  | 'launch'
  | 'verify'

export type StepStatus = 'pending' | 'running' | 'ok' | 'warn' | 'failed'

export interface StepEvent {
  readonly stepId: StepId
  readonly status: StepStatus
  /** 0-1 for steps that report progress (download_apk, install_apk). */
  readonly progress?: number
  /** Technical line for the collapsible log (command + short output). No personal data beyond the serial. */
  readonly logLine?: string
}

/** Preserve installs only the app. Provision additionally takes device ownership and configures Android. */
export type InstallMode = 'preserve' | 'provision'

export function stepsForMode(mode: InstallMode): readonly StepId[] {
  return mode === 'preserve' ? ['download_apk', 'install_apk', 'verify'] : STEP_ORDER
}

export interface InstallReport {
  readonly mode?: InstallMode
  readonly ok: boolean
  /** Final status per step. A 'warn' step did not stop the install (best-effort, same as the script's `|| true`). */
  readonly steps: Readonly<Record<StepId, StepStatus>>
  readonly deviceOwnerConfirmed: boolean
  readonly homeRoleConfirmed: boolean
  readonly device: DeviceInfo
  readonly error?: InstallerError
}

export interface ApkManifest {
  readonly package: string
  readonly adminReceiver: string
  readonly sourceRepo: string
  readonly sourceCommit: string
  readonly signing: string
  /** SHA-256 of the APK's signing certificate, 64 hex characters. A published page only installs the pinned one. */
  readonly signingCertSha256?: string
  readonly sha256: string
  readonly size: number
  readonly versionName?: string | undefined
  readonly versionCode?: number | undefined
}

export const STEP_ORDER: readonly StepId[] = [
  'download_apk',
  'install_apk',
  'device_owner',
  'three_button_nav',
  'roles',
  'special_permissions',
  'system_settings',
  'mute_factory_notifications',
  'launch',
  'verify',
]

/**
 * The public API the UI calls. Implemented in src/core/index.ts:
 *
 *   inspectDevice(session): Promise<DeviceInfo>
 *   preflight(info, manifest): PreflightIssue[]
 *   loadApk(baseUrl, onProgress): Promise<{ manifest: ApkManifest; bytes: Uint8Array }>   // verifies sha256
 *   runInstall(session, apk, manifest, onEvent): Promise<InstallReport>
 *
 * And in src/transports/index.ts:
 *
 *   isWebUsbSupported(): boolean
 *   connectWebUsb(): Promise<DeviceSession>          // opens the browser chooser; throws InstallerError
 *   connectDevBridge(wsUrl): Promise<DeviceSession>  // dev only: WebSocket bridge to an emulator's adbd
 */
