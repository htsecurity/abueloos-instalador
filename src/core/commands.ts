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
  battery: 'dumpsys battery',
  homeRoleHolders: `cmd role get-role-holders --user 0 ${HOME_ROLE}`,
} as const

export function packagePathCommand(packageName: string): string {
  // Same validation as the manifest: the name goes into a shell string.
  assertSafeIdentity(packageName, `${packageName}/.X`)
  return `pm path ${packageName}`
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
