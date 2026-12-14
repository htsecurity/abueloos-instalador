import { verifyApk } from './apk'
import type { InstallCommands } from './commands'
import { READ_COMMANDS } from './commands'
import { classifyDeviceOwnerFailure, describeDeviceOwnerFailure } from './dpm-errors'
import { parseAccountCount, parseDeviceOwner } from './parsers'
import { confirmsHome, listUsers } from './inspect'
import { formatLogLine } from './step-tracker'
import type { StepTracker } from './step-tracker'
import { InstallerError } from './types'
import type { ApkManifest, DeviceOwnerFailureReason, DeviceSession, ShellResult, StepId } from './types'

/** What one step needs. Steps return 'ok' or 'warn'; a thrown InstallerError aborts the whole install. */
export interface StepContext {
  readonly session: DeviceSession
  readonly apk: Uint8Array
  readonly manifest: ApkManifest
  readonly commands: InstallCommands
  readonly tracker: StepTracker
  readonly sleep: (ms: number) => Promise<void>
  readonly now: () => number
}

export type StepOutcome = 'ok' | 'warn'
export type StepRunner = (context: StepContext) => Promise<StepOutcome>

/** Same pause as the script before it retries the HOME role. */
const HOME_ROLE_RETRY_DELAY_MS = 3000
/**
 * Not in the script: right after it boots, Android 14 answers `dpm set-device-owner` with "there are already
 * some accounts on the device" although it has none (its account check is still warming up; seen on the test
 * emulator seconds after a wipe). When the phone itself lists 0 accounts, wait and ask again a few times.
 */
const DEVICE_OWNER_RETRY_DELAY_MS = 5000
const DEVICE_OWNER_MAX_ATTEMPTS = 8
/** `cmd appops` answer for an app that is not on this phone: nothing to mute, not a failure. */
const APP_NOT_INSTALLED = /No UID for/i
/**
 * Package-manager refusals that no retry from this page can fix: the phone already has an AbueloOS signed
 * with another key, or a newer build than the one this page carries.
 */
const INCOMPATIBLE_EXISTING_APP = /INSTALL_FAILED_(UPDATE_INCOMPATIBLE|VERSION_DOWNGRADE)/

async function run(context: StepContext, stepId: StepId, command: string): Promise<ShellResult> {
  const result = await context.session.shell(command)
  context.tracker.log(stepId, formatLogLine(command, result))
  return result
}

/** Runs every command even if one fails (the script's `|| true`). True when all of them exited with 0. */
async function runBestEffort(context: StepContext, stepId: StepId, commands: readonly string[]): Promise<boolean> {
  let allOk = true
  for (const command of commands) {
    const result = await run(context, stepId, command)
    if (result.exitCode !== 0) allOk = false
  }
  return allOk
}

/** The APK was downloaded by loadApk; here it is checked once more against the manifest before it is sent. */
const checkApk: StepRunner = async (context) => {
  await verifyApk(context.apk, context.manifest)
  context.tracker.log('download_apk', `apk ready: ${context.apk.byteLength.toString()} bytes, sha256 ${context.manifest.sha256}`)
  return 'ok'
}

/** Script step 2: `adb install -r`. */
const installApk: StepRunner = async (context) => {
  const { session, apk, tracker } = context
  try {
    await session.installApk(apk, (sent, total) => tracker.progress('install_apk', total > 0 ? sent / total : 0))
  } catch (error) {
    if (error instanceof InstallerError && error.code !== 'apk_install_failed') throw error
    const detail = error instanceof InstallerError ? error.detail : error instanceof Error ? error.message : String(error)
    throw new InstallerError(INCOMPATIBLE_EXISTING_APP.test(detail) ? 'apk_incompatible_existing' : 'apk_install_failed', detail)
  }
  tracker.log('install_apk', `$ pm install -r --user current (${apk.byteLength.toString()} bytes) -> Success`)
  return 'ok'
}

async function readDeviceOwner(context: StepContext): Promise<string | null> {
  const dump = await context.session.shell(context.commands.devicePolicyDump)
  const owner = parseDeviceOwner(dump.stdout)
  context.tracker.log('device_owner', `$ ${context.commands.devicePolicyDump} -> Device Owner: ${owner ?? 'none'}`)
  return owner
}

/**
 * Printed by dpm when an earlier refused attempt already made the receiver an active admin. Seen on the Android 17
 * emulator during the post-boot warm-up: some retries print only this line (exit 255), without the accounts error.
 * On its own it names no cause, so it is treated like the warm-up and only retried while the phone lists 0 accounts.
 */
const LEFTOVER_ADMIN_NOTICE = /was already an admin for user \d+\. No need to set it again/i

/**
 * Printed for a few seconds after dpm refused (the refused admin is still being cleaned up). Seen on the Android 14
 * emulator when retrying right after removing an extra user: the second try, 3 s later, succeeded.
 */
const ADMIN_BEING_REMOVED = /Trying to set an admin which is being removed/i
const ADMIN_BEING_REMOVED_DELAY_MS = 3000

/** True when dpm blames accounts (or only repeats the leftover-admin notice) but the phone lists none. */
async function isAccountCheckWarmingUp(context: StepContext, failure: ShellResult): Promise<boolean> {
  const output = `${failure.stdout}\n${failure.stderr}`
  const reason = classifyDeviceOwnerFailure(output)
  const onlyLeftoverAdmin = reason === 'other' && LEFTOVER_ADMIN_NOTICE.test(output)
  if (reason !== 'has_accounts' && !onlyLeftoverAdmin) return false
  const accounts = parseAccountCount((await context.session.shell(READ_COMMANDS.accounts)).stdout)
  context.tracker.log('device_owner', `$ ${READ_COMMANDS.accounts} -> ${accounts.toString()} accounts`)
  return accounts === 0
}

interface SetDeviceOwnerOutcome {
  readonly result: ShellResult
  /** Why it failed; undefined when dpm exited with 0. */
  readonly reason?: DeviceOwnerFailureReason
}

async function runSetDeviceOwner(context: StepContext): Promise<SetDeviceOwnerOutcome> {
  for (let attempt = 1; ; attempt += 1) {
    const result = await run(context, 'device_owner', context.commands.setDeviceOwner)
    if (result.exitCode === 0) return { result }
    const output = `${result.stdout}\n${result.stderr}`
    const reason = classifyDeviceOwnerFailure(output)
    if (ADMIN_BEING_REMOVED.test(output) && attempt < DEVICE_OWNER_MAX_ATTEMPTS) {
      await context.sleep(ADMIN_BEING_REMOVED_DELAY_MS)
      continue
    }
    if (!(await isAccountCheckWarmingUp(context, result))) return { result, reason }
    // Out of attempts while the phone itself lists no accounts: telling the person to remove accounts would be wrong.
    if (attempt >= DEVICE_OWNER_MAX_ATTEMPTS) return { result, reason: 'account_check_not_ready' }
    await context.sleep(DEVICE_OWNER_RETRY_DELAY_MS)
  }
}

/** Evidence for a report: which users the phone admits to when dpm says there are several. */
async function logUsers(context: StepContext): Promise<void> {
  const users = await listUsers(context.session)
  const described = users.map((user) => `${user.id.toString()} ${user.type ?? '?'} ${user.name ?? ''}`.trim())
  context.tracker.log('device_owner', `users seen by pm list users + dumpsys user: ${described.join(', ') || 'none'}`)
}

/** Script step 3. Skipped when AbueloOS already is the device owner; confirmed by reading the policy back. */
const setDeviceOwner: StepRunner = async (context) => {
  const { manifest } = context
  if ((await readDeviceOwner(context)) === manifest.package) return 'ok'

  const { result, reason } = await runSetDeviceOwner(context)
  if (reason === 'extra_users') await logUsers(context)
  if (reason !== undefined) {
    const detail = describeDeviceOwnerFailure(`${result.stdout}\n${result.stderr}`)
    throw new InstallerError('device_owner_failed', detail, reason)
  }
  const owner = await readDeviceOwner(context)
  if (owner !== manifest.package) {
    throw new InstallerError(
      'device_owner_failed',
      `other: dpm reported success but the device owner is ${owner ?? 'not set'}`,
      'other',
    )
  }
  return 'ok'
}

/** Script step 4. */
const threeButtonNav: StepRunner = async (context) =>
  (await runBestEffort(context, 'three_button_nav', [context.commands.threeButtonNav])) ? 'ok' : 'warn'

async function isHomeHolder(context: StepContext): Promise<boolean> {
  const result = await run(context, 'roles', context.commands.homeRoleHolders)
  return confirmsHome(context.session, result, context.manifest.package)
}

/** Script step 5: HOME, DIALER and CALL_SCREENING, then check HOME and retry it once after 3 s. */
const assignRoles: StepRunner = async (context) => {
  const { commands } = context
  await runBestEffort(context, 'roles', [commands.addHomeRole])
  const othersOk = await runBestEffort(context, 'roles', commands.addOtherRoles)
  let home = await isHomeHolder(context)
  if (!home) {
    await context.sleep(HOME_ROLE_RETRY_DELAY_MS)
    await runBestEffort(context, 'roles', [commands.addHomeRole])
    home = await isHomeHolder(context)
  }
  // Without HOME this is still only a warning: as device owner AbueloOS makes itself the home screen when it starts.
  return home && othersOk ? 'ok' : 'warn'
}

/** Script step 6. */
const specialPermissions: StepRunner = async (context) =>
  (await runBestEffort(context, 'special_permissions', context.commands.specialPermissions)) ? 'ok' : 'warn'

/** Script step 7: lock screen off, display and animation settings, clock sync. */
const systemSettings: StepRunner = async (context) => {
  const { commands } = context
  const all = [commands.disableLockScreen, ...commands.systemSettings, commands.syncTime(context.now())]
  return (await runBestEffort(context, 'system_settings', all)) ? 'ok' : 'warn'
}

/** Script step 8. An app that is not installed has nothing to mute and does not count as a failure. */
const muteFactoryNotifications: StepRunner = async (context) => {
  let outcome: StepOutcome = 'ok'
  for (const command of context.commands.muteFactoryNotifications) {
    const result = await run(context, 'mute_factory_notifications', command)
    const notInstalled = APP_NOT_INSTALLED.test(`${result.stdout}\n${result.stderr}`)
    if (result.exitCode !== 0 && !notInstalled) outcome = 'warn'
  }
  return outcome
}

/** Script step 9: wake the screen first, an activity started with the screen off is paused at once. */
const launch: StepRunner = async (context) => {
  await runBestEffort(context, 'launch', [context.commands.wakeUp])
  const result = await run(context, 'launch', context.commands.launch)
  const failed = result.exitCode !== 0 || /^Error/m.test(`${result.stdout}\n${result.stderr}`)
  return failed ? 'warn' : 'ok'
}

// Not mirrored on purpose: step 2b (WhatsApp side-load, needs apksigner and a vendor APK) and
// step 10 (family cloud, needs credentials from a private .env). Both are out of scope for the web installer.
export const INSTALL_STEPS: readonly (readonly [StepId, StepRunner])[] = [
  ['download_apk', checkApk],
  ['install_apk', installApk],
  ['device_owner', setDeviceOwner],
  ['three_button_nav', threeButtonNav],
  ['roles', assignRoles],
  ['special_permissions', specialPermissions],
  ['system_settings', systemSettings],
  ['mute_factory_notifications', muteFactoryNotifications],
  ['launch', launch],
]
