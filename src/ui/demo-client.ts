/**
 * Simulated phone for demos, screenshots and UI tests. It never touches USB or the network.
 * Every log line is prefixed with "[demo]" so nobody mistakes it for a real install log.
 */
import { OFFICIAL_APK } from '../core/official-build'
import { InstallerError, STEP_ORDER, stepsForMode } from '../core/types'
import type {
  AndroidUser,
  ApkManifest,
  DeviceInfo,
  DeviceSession,
  InstallReport,
  InstallMode,
  PreflightIssue,
  StepEvent,
  StepId,
  StepStatus,
  UserCleanupResult,
} from '../core/types'
import type { ApkProgressHandler, InstallerClient, LoadedApk } from './installer-client'

export const DEMO_SCENARIOS = [
  'ok',
  'accounts',
  'busy',
  'unauthorized',
  'owner-fail',
  'unsupported',
  'already',
  'update',
  // A work profile and cloned apps the check finds; removing them from the page fixes it.
  'extra-users',
  // Issue #10 (Realme): no list shows the extra user, dpm refuses; the hidden clone-apps user is found and removed.
  'hidden-user',
] as const
export type DemoScenario = (typeof DEMO_SCENARIOS)[number]

export interface DemoOptions {
  /** Shortens every simulated wait (used by automated tests). */
  readonly fast?: boolean
}

const DEMO_PACKAGE = 'org.abueloos.os'
const MIN_SDK = 28
const LOW_BATTERY_PERCENT = 20
const DEMO_APK_BYTES = OFFICIAL_APK.size
const PROGRESS_TICKS = 5
const FAST_FACTOR = 0.12

const DEMO_MANIFEST: ApkManifest = {
  package: DEMO_PACKAGE,
  adminReceiver: `${DEMO_PACKAGE}/.AbueloDeviceAdminReceiver`,
  sourceRepo: 'https://github.com/htsecurity/movil-abuelos',
  sourceCommit: 'demo',
  signing: 'demo',
  sha256: 'demo',
  size: DEMO_APK_BYTES,
}

const STEP_LOG: Readonly<Record<StepId, string>> = {
  download_apk: 'apk ready, sha256 verified',
  install_apk: '$ pm install -r --user current abueloos.apk -> Success',
  device_owner: `$ dpm set-device-owner ${DEMO_MANIFEST.adminReceiver} -> Success`,
  three_button_nav: '$ cmd overlay enable com.android.internal.systemui.navbar.threebutton -> ok',
  roles: '$ cmd role add-role-holder android.app.role.HOME / DIALER / CALL_SCREENING -> ok',
  special_permissions: '$ appops set WRITE_SETTINGS, SCHEDULE_EXACT_ALARM; allow_dnd; deviceidle whitelist -> ok',
  system_settings: '$ settings put system/global/secure ... ; SYNC_TIME -> ok',
  mute_factory_notifications: '$ cmd appops set <factory apps> POST_NOTIFICATION ignore -> ok',
  launch: `$ am start -n ${DEMO_PACKAGE}/.HomeActivity -> ok`,
  verify: '$ dumpsys device_policy; cmd role get-role-holders android.app.role.HOME -> confirmed',
}

const SEVERAL_USERS_DETAIL =
  'java.lang.IllegalStateException: Not allowed to set the device owner because there are already several users on the device.'
const DEMO_EXTRA_USERS: readonly AndroidUser[] = [
  { id: 10, name: 'Trabajo', type: 'profile.MANAGED' },
  { id: 999, name: null, type: 'profile.CLONE' },
]
const HIDDEN_USER: AndroidUser = { id: 999, name: null, type: null }

const OWNER_FAIL_DETAIL =
  'java.lang.IllegalStateException: Not allowed to set the device owner because there are already some accounts on the device'

export function parseDemoScenario(value: string | null): DemoScenario {
  const match = DEMO_SCENARIOS.find((scenario) => scenario === value)
  return match ?? 'ok'
}

function demoDevice(scenario: DemoScenario, usersRemoved = false): DeviceInfo {
  const provisioned = scenario === 'already'
  const extraUsers = scenario === 'extra-users' && !usersRemoved ? DEMO_EXTRA_USERS : []
  return {
    serial: 'DEMO-0000-0000',
    manufacturer: 'Demo',
    model: 'Phone 1',
    androidRelease: '14',
    sdk: 34,
    accountCount: scenario === 'accounts' ? 2 : 0,
    deviceOwnerPackage: provisioned ? DEMO_PACKAGE : null,
    userCount: 1 + extraUsers.length,
    extraUsers,
    batteryPercent: 78,
    abueloosInstalled: provisioned || scenario === 'update',
  }
}

/** Same rules the real preflight applies, kept here so the demo needs nothing from the core. */
function demoPreflight(info: DeviceInfo, manifest: ApkManifest): readonly PreflightIssue[] {
  const issues: PreflightIssue[] = []
  if (info.sdk < MIN_SDK) issues.push({ code: 'android_too_old', severity: 'block', value: String(info.sdk) })
  if (info.accountCount > 0) {
    issues.push({ code: 'has_accounts', severity: 'block', value: String(info.accountCount) })
  }
  if (info.deviceOwnerPackage !== null && info.deviceOwnerPackage !== manifest.package) {
    issues.push({ code: 'other_device_owner', severity: 'block', value: info.deviceOwnerPackage })
  }
  if (info.userCount > 1) issues.push({ code: 'extra_users', severity: 'block', value: String(info.userCount) })
  if (info.deviceOwnerPackage === manifest.package) {
    issues.push({ code: 'already_provisioned', severity: 'info', value: manifest.package })
  }
  if (info.batteryPercent !== null && info.batteryPercent < LOW_BATTERY_PERCENT) {
    issues.push({ code: 'low_battery', severity: 'warn', value: String(info.batteryPercent) })
  }
  return issues
}

function pendingSteps(): Record<StepId, StepStatus> {
  const entries = STEP_ORDER.map((stepId): [StepId, StepStatus] => [stepId, 'pending'])
  return Object.fromEntries(entries) as Record<StepId, StepStatus>
}

export function createDemoClient(scenario: DemoScenario = 'ok', options: DemoOptions = {}): InstallerClient {
  const factor = options.fast === true ? FAST_FACTOR : 1
  const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms * factor))

  let connectAttempts = 0
  let installAttempts = 0
  let sessionOpen = false
  let usersRemoved = false

  const session: DeviceSession = {
    serial: demoDevice(scenario).serial,
    shell: () => Promise.resolve({ stdout: '', stderr: '', exitCode: 0 }),
    installApk: () => Promise.resolve(),
    close: () => {
      sessionOpen = false
      return Promise.resolve()
    },
  }

  const assertOpen = (): void => {
    if (!sessionOpen) throw new InstallerError('connection_lost', '[demo] session closed')
  }

  async function connect(onWaitingForAuthorization?: () => void): Promise<DeviceSession> {
    connectAttempts += 1
    const firstAttempt = connectAttempts === 1
    await wait(700)
    if (scenario === 'unsupported') throw new InstallerError('unsupported_browser', '[demo] navigator.usb is missing')
    if (scenario === 'busy' && firstAttempt) {
      throw new InstallerError('device_busy', '[demo] claimInterface failed: the interface is in use')
    }
    onWaitingForAuthorization?.()
    await wait(2200)
    if (scenario === 'unauthorized' && firstAttempt) {
      throw new InstallerError('unauthorized', '[demo] the authorization prompt was not accepted')
    }
    sessionOpen = true
    return session
  }

  async function inspect(): Promise<DeviceInfo> {
    await wait(500)
    assertOpen()
    return demoDevice(scenario, usersRemoved)
  }

  async function loadApk(onProgress?: ApkProgressHandler): Promise<LoadedApk> {
    for (let tick = 1; tick <= PROGRESS_TICKS; tick += 1) {
      await wait(160)
      onProgress?.(Math.round((DEMO_APK_BYTES * tick) / PROGRESS_TICKS), DEMO_APK_BYTES)
    }
    return { manifest: DEMO_MANIFEST, bytes: new Uint8Array(0) }
  }

  async function runInstall(
    _session: DeviceSession,
    _apk: Uint8Array,
    _manifest: ApkManifest,
    onEvent: (event: StepEvent) => void,
    { mode }: { readonly mode: InstallMode },
  ): Promise<InstallReport> {
    installAttempts += 1
    const ownerFails = scenario === 'owner-fail' && installAttempts === 1
    const hiddenUserBlocks = scenario === 'hidden-user' && !usersRemoved
    const steps = pendingSteps()
    const device = demoDevice(scenario, usersRemoved)

    for (const stepId of stepsForMode(mode)) {
      assertOpen()
      onEvent({ stepId, status: 'running' })
      if (stepId === 'install_apk') {
        for (let tick = 1; tick <= PROGRESS_TICKS; tick += 1) {
          await wait(220)
          onEvent({ stepId, status: 'running', progress: tick / PROGRESS_TICKS })
        }
      } else {
        await wait(stepId === 'download_apk' ? 150 : 650)
      }
      assertOpen()

      if (stepId === 'device_owner' && hiddenUserBlocks) {
        const error = new InstallerError('device_owner_failed', `extra_users: [${SEVERAL_USERS_DETAIL}]`, 'extra_users')
        steps[stepId] = 'failed'
        onEvent({ stepId, status: 'failed', logLine: `[demo] $ dpm set-device-owner -> ${SEVERAL_USERS_DETAIL}` })
        return { ok: false, steps, deviceOwnerConfirmed: false, homeRoleConfirmed: false, device, error }
      }

      if (stepId === 'device_owner' && ownerFails) {
        const error = new InstallerError('device_owner_failed', OWNER_FAIL_DETAIL, 'has_accounts')
        steps[stepId] = 'failed'
        onEvent({ stepId, status: 'failed', logLine: `[demo] $ dpm set-device-owner -> ${OWNER_FAIL_DETAIL}` })
        return { ok: false, steps, deviceOwnerConfirmed: false, homeRoleConfirmed: false, device, error }
      }

      // The 'already' scenario shows what a best-effort step that did not apply looks like.
      const status: StepStatus = scenario === 'already' && stepId === 'three_button_nav' ? 'warn' : 'ok'
      steps[stepId] = status
      const log = mode === 'preserve' && stepId === 'verify' ? 'package installed, owner unchanged' : STEP_LOG[stepId]
      onEvent({ stepId, status, logLine: `[demo] ${log}` })
    }

    if (mode === 'preserve') {
      const managed = device.deviceOwnerPackage === DEMO_PACKAGE
      return { ok: true, steps, mode, deviceOwnerConfirmed: managed, homeRoleConfirmed: managed,
        device: { ...device, abueloosInstalled: true } }
    }
    const provisioned: DeviceInfo = { ...device, deviceOwnerPackage: DEMO_PACKAGE, abueloosInstalled: true }
    // 'already' also ends with the home role not confirmed, the other best-effort outcome the script allows.
    const homeRoleConfirmed = scenario !== 'already'
    return { ok: true, steps, deviceOwnerConfirmed: true, homeRoleConfirmed, device: provisioned }
  }

  async function removeExtraUsers(): Promise<UserCleanupResult> {
    await wait(1500)
    assertOpen()
    const listed = demoDevice(scenario, usersRemoved).extraUsers
    const probedHidden = listed.length === 0
    const hiddenThere = scenario === 'hidden-user' && !usersRemoved
    const removed = probedHidden ? (hiddenThere ? [HIDDEN_USER] : []) : listed
    usersRemoved = true
    const targets = probedHidden ? [HIDDEN_USER] : listed
    const logLines = targets.map(
      (user) => `[demo] $ pm remove-user ${user.id.toString()} -> ${removed.includes(user) ? 'Success: removed user' : "Error: couldn't remove user"}`,
    )
    return { removed, remaining: [], probedHidden, logLines }
  }

  return {
    isSupported: () => scenario !== 'unsupported',
    removeExtraUsers,
    connect,
    inspect,
    preflight: demoPreflight,
    loadApk,
    runInstall,
  }
}
