import { buildInstallCommands, READ_COMMANDS } from './commands'
import { INSTALL_STEPS } from './install-steps'
import type { StepContext } from './install-steps'
import { confirmsHome, inspectDevice } from './inspect'
import { blockingIssues, issuesForMode, preflight } from './preflight'
import { StepTracker } from './step-tracker'
import { InstallerError, stepsForMode } from './types'
import type { ApkManifest, DeviceInfo, DeviceSession, InstallMode, InstallReport, StepEvent } from './types'

/** Clock and timer, replaceable in tests. */
export interface InstallOptions {
  readonly mode?: InstallMode
  readonly sleep?: (ms: number) => Promise<void>
  readonly now?: () => number
}

interface Confirmation {
  readonly device: DeviceInfo
  readonly deviceOwnerConfirmed: boolean
  readonly homeRoleConfirmed: boolean
}

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

function toInstallerError(error: unknown): InstallerError {
  if (error instanceof InstallerError) return error
  return new InstallerError('unknown', error instanceof Error ? error.message : String(error))
}

/** Final step: looks at the phone again instead of trusting what the commands printed. */
async function verify(context: StepContext): Promise<Confirmation> {
  const { session, manifest, tracker } = context
  const device = await inspectDevice(session, manifest.package)
  const holders = await session.shell(READ_COMMANDS.homeRoleHolders)
  const deviceOwnerConfirmed = device.deviceOwnerPackage === manifest.package
  const homeRoleConfirmed = await confirmsHome(session, holders, manifest.package)
  tracker.log(
    'verify',
    `device owner: ${device.deviceOwnerPackage ?? 'none'}, home role: ${holders.stdout.trim() || 'none'}`,
  )
  return { device, deviceOwnerConfirmed, homeRoleConfirmed }
}

/**
 * By default only install the APK and verify it. Provisioning must be selected explicitly.
 *
 * Resolves with a report in every case once the phone has been inspected: a failed install is
 * `{ ok: false, error }`, not a rejection. It only rejects when the manifest is unsafe or the first
 * inspection of the phone fails (there is no device to report about yet).
 */
export async function runInstall(
  session: DeviceSession,
  apk: Uint8Array,
  manifest: ApkManifest,
  onEvent: (event: StepEvent) => void,
  options: InstallOptions = {},
): Promise<InstallReport> {
  const commands = buildInstallCommands(manifest)
  const tracker = new StepTracker(onEvent)
  const before = await inspectDevice(session, manifest.package)
  const unconfirmed = { deviceOwnerConfirmed: false, homeRoleConfirmed: false }

  const mode = options.mode === 'provision' ? 'provision' : 'preserve'
  const blocked = blockingIssues(issuesForMode(preflight(before, manifest), mode))
  if (blocked.length > 0) {
    const detail = blocked.map((issue) => `${issue.code}=${issue.value}`).join(', ')
    const error = new InstallerError('preflight_blocked', detail)
    return { ok: false, steps: tracker.snapshot(), ...unconfirmed, device: before, error }
  }

  const context: StepContext = {
    session,
    apk,
    manifest,
    commands,
    tracker,
    sleep: options.sleep ?? defaultSleep,
    now: options.now ?? Date.now,
  }

  for (const [stepId, runStep] of INSTALL_STEPS) {
    if (!stepsForMode(mode).includes(stepId)) continue
    tracker.set(stepId, 'running')
    try {
      tracker.set(stepId, await runStep(context))
    } catch (cause) {
      const error = toInstallerError(cause)
      tracker.set(stepId, 'failed', error.message)
      return { ok: false, steps: tracker.snapshot(), ...unconfirmed, device: before, error }
    }
  }

  tracker.set('verify', 'running')
  try {
    const confirmation = await verify(context)
    if (mode === 'preserve') {
      if (!confirmation.device.abueloosInstalled || before.deviceOwnerPackage !== confirmation.device.deviceOwnerPackage) {
        throw new InstallerError('apk_install_failed', 'Could not verify package or unchanged device owner')
      }
      tracker.set('verify', 'ok')
      return { ok: true, mode, steps: tracker.snapshot(), ...confirmation }
    }
    if (!confirmation.deviceOwnerConfirmed) {
      const error = new InstallerError('device_owner_failed', 'other: the device owner is not set after the install', 'other')
      tracker.set('verify', 'failed', error.message)
      return { ok: false, steps: tracker.snapshot(), ...confirmation, error }
    }
    tracker.set('verify', confirmation.homeRoleConfirmed ? 'ok' : 'warn')
    return { ok: true, steps: tracker.snapshot(), ...confirmation }
  } catch (cause) {
    const error = toInstallerError(cause)
    tracker.set('verify', 'failed', error.message)
    return { ok: false, steps: tracker.snapshot(), ...unconfirmed, device: before, error }
  }
}
