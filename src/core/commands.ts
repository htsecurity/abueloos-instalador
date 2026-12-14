import { assertSafeIdentity } from './manifest'
import type { ApkManifest } from './types'

/**
 * Every shell command the installer can run, mirroring scripts/provision_phone.sh of htsecurity/movil-abuelos.
 * This is a fixed allowlist: the only variable parts are the package and admin receiver of the manifest
 * (validated before interpolation) and the clock for the time sync.
 */
export interface InstallCommands {
  readonly devicePolicyDump: string
  readonly setDeviceOwner: string
  readonly threeButtonNav: string
  readonly addHomeRole: string
  readonly addOtherRoles: readonly string[]
  readonly homeRoleHolders: string
  readonly specialPermissions: readonly string[]
  readonly disableLockScreen: string
  readonly systemSettings: readonly string[]
  readonly syncTime: (epochMs: number) => string
  readonly muteFactoryNotifications: readonly string[]
  readonly wakeUp: string
  readonly launch: string
}

const HOME_ROLE = 'android.app.role.HOME'
const OTHER_ROLES = ['android.app.role.DIALER', 'android.app.role.CALL_SCREENING'] as const
/** The receiver listens for this exact action (hard-coded in the script as well). */
const SYNC_TIME_ACTION = 'org.abueloos.os.SYNC_TIME'
const NOISY_FACTORY_APPS = [
  'com.motorola.moto',
  'com.motorola.actions',
  'com.motorola.genie',
  'com.google.android.youtube',
  'com.google.android.apps.photos',
] as const

export const READ_COMMANDS = {
  manufacturer: 'getprop ro.product.manufacturer',
  model: 'getprop ro.product.model',
  androidRelease: 'getprop ro.build.version.release',
  sdk: 'getprop ro.build.version.sdk',
  accounts: 'dumpsys account',
  devicePolicy: 'dumpsys device_policy',
  users: 'pm list users',
  /** Lists users some makers leave out of `pm list users`, and gives each one's type (clone, work…). */
  userDetails: 'dumpsys user',
  battery: 'dumpsys battery',
  currentUser: 'am get-current-user',
  resolveHome: 'cmd package resolve-activity --brief --user 0 -a android.intent.action.MAIN -c android.intent.category.HOME',
  homeRoleHolders: `cmd role get-role-holders --user 0 ${HOME_ROLE}`,
} as const

export function packagePathCommand(packageName: string, user: number | 'current' = 'current'): string {
  // Same validation as the manifest: the name goes into a shell string.
  assertSafeIdentity(packageName, `${packageName}/.X`)
  if (user !== 'current' && (!Number.isSafeInteger(user) || user < 0)) throw new Error('Invalid Android user')
  return `pm path --user ${user} ${packageName}`
}

/** The main user. Never removed: it is the phone itself. */
export const MAIN_USER_ID = 0
/**
 * Where Xiaomi (Second space / Dual apps) and Oppo, Realme and OnePlus ("Clone apps") keep their clone user. Some of
 * these phones leave it out of every list while `dpm` still counts it, so it is the one id tried without seeing it.
 */
export const HIDDEN_CLONE_USER_ID = 999

/** `pm remove-user <id>`: only a positive whole number reaches the shell, and never the main user. */
export function removeUserCommand(userId: number): string {
  if (!Number.isSafeInteger(userId) || userId <= MAIN_USER_ID) {
    throw new Error(`refusing to remove user ${String(userId)}`)
  }
  return `pm remove-user ${userId.toString()}`
}

export function buildInstallCommands(manifest: Pick<ApkManifest, 'package' | 'adminReceiver'>): InstallCommands {
  assertSafeIdentity(manifest.package, manifest.adminReceiver)
  const pkg = manifest.package
  const admin = manifest.adminReceiver
  const addRole = (role: string): string => `cmd role add-role-holder --user 0 ${role} ${pkg} 0`

  return {
    devicePolicyDump: READ_COMMANDS.devicePolicy,
    // Step 3
    setDeviceOwner: `dpm set-device-owner ${admin}`,
    // Step 4
    threeButtonNav: 'cmd overlay enable com.android.internal.systemui.navbar.threebutton',
    // Step 5
    addHomeRole: addRole(HOME_ROLE),
    addOtherRoles: OTHER_ROLES.map(addRole),
    homeRoleHolders: READ_COMMANDS.homeRoleHolders,
    // Step 6
    specialPermissions: [
      `appops set ${pkg} WRITE_SETTINGS allow`,
      `appops set ${pkg} SCHEDULE_EXACT_ALARM allow`,
      `cmd notification allow_dnd ${pkg}`,
      `dumpsys deviceidle whitelist +${pkg}`,
    ],
    // Step 7
    disableLockScreen: 'locksettings set-disabled true',
    systemSettings: [
      'settings put system screen_off_timeout 120000',
      'settings put system screen_brightness_mode 0',
      'settings put system screen_brightness 185',
      'settings put global window_animation_scale 0.5',
      'settings put global transition_animation_scale 0.5',
      'settings put global animator_duration_scale 0.5',
      'settings put global airplane_mode_radios bluetooth,uwb,wimax',
      'settings put secure volume_hush_gesture 0',
    ],
    syncTime: (epochMs) =>
      `am broadcast -a ${SYNC_TIME_ACTION} -n ${admin} --el epoch_ms ${Math.trunc(epochMs).toString()}`,
    // Step 8
    muteFactoryNotifications: NOISY_FACTORY_APPS.map((app) => `cmd appops set ${app} POST_NOTIFICATION ignore`),
    // Step 9
    wakeUp: 'input keyevent KEYCODE_WAKEUP',
    launch: `am start -n ${pkg}/.HomeActivity`,
  }
}
