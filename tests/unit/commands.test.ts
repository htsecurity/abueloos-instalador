import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { buildInstallCommands, packagePathCommand } from '../../src/core/commands'
import {
  ABUELOOS_ADMIN_RECEIVER,
  ABUELOOS_PACKAGE,
  assertPublishableApk,
  isOfficialBuild,
  OFFICIAL_SIGNING_CERT_SHA256,
  parseApkManifest,
} from '../../src/core/manifest'
import { InstallerError } from '../../src/core/types'

const IDENTITY = { package: 'org.abueloos.os', adminReceiver: 'org.abueloos.os/.AbueloDeviceAdminReceiver' }
const MANIFEST = {
  ...IDENTITY,
  sourceRepo: 'https://github.com/htsecurity/movil-abuelos',
  sourceCommit: '130155db87ba64857cf2929635fcaf20f90c1257',
  signing: 'test key',
  sha256: '42d29f29d0434c1a0001a736308f4a5355262fb7414129fd9c747ea91cc523de',
  size: 1321361,
}

describe('buildInstallCommands', () => {
  test('builds exactly the commands of provision_phone.sh', () => {
    const commands = buildInstallCommands(IDENTITY)
    expect(commands.setDeviceOwner).toBe('dpm set-device-owner org.abueloos.os/.AbueloDeviceAdminReceiver')
    expect(commands.threeButtonNav).toBe('cmd overlay enable com.android.internal.systemui.navbar.threebutton')
    expect(commands.addHomeRole).toBe('cmd role add-role-holder --user 0 android.app.role.HOME org.abueloos.os 0')
    expect(commands.addOtherRoles).toEqual([
      'cmd role add-role-holder --user 0 android.app.role.DIALER org.abueloos.os 0',
      'cmd role add-role-holder --user 0 android.app.role.CALL_SCREENING org.abueloos.os 0',
    ])
    expect(commands.homeRoleHolders).toBe('cmd role get-role-holders --user 0 android.app.role.HOME')
    expect(commands.specialPermissions).toEqual([
      'appops set org.abueloos.os WRITE_SETTINGS allow',
      'appops set org.abueloos.os SCHEDULE_EXACT_ALARM allow',
      'cmd notification allow_dnd org.abueloos.os',
      'dumpsys deviceidle whitelist +org.abueloos.os',
    ])
    expect(commands.disableLockScreen).toBe('locksettings set-disabled true')
    expect(commands.systemSettings).toEqual([
      'settings put system screen_off_timeout 120000',
      'settings put system screen_brightness_mode 0',
      'settings put system screen_brightness 185',
      'settings put global window_animation_scale 0.5',
      'settings put global transition_animation_scale 0.5',
      'settings put global animator_duration_scale 0.5',
      'settings put global airplane_mode_radios bluetooth,uwb,wimax',
      'settings put secure volume_hush_gesture 0',
    ])
    expect(commands.syncTime(1796878669133.7)).toBe(
      'am broadcast -a org.abueloos.os.SYNC_TIME -n org.abueloos.os/.AbueloDeviceAdminReceiver --el epoch_ms 1796878669133',
    )
    expect(commands.muteFactoryNotifications).toEqual([
      'cmd appops set com.motorola.moto POST_NOTIFICATION ignore',
      'cmd appops set com.motorola.actions POST_NOTIFICATION ignore',
      'cmd appops set com.motorola.genie POST_NOTIFICATION ignore',
      'cmd appops set com.google.android.youtube POST_NOTIFICATION ignore',
      'cmd appops set com.google.android.apps.photos POST_NOTIFICATION ignore',
    ])
    expect(commands.wakeUp).toBe('input keyevent KEYCODE_WAKEUP')
    expect(commands.launch).toBe('am start -n org.abueloos.os/.HomeActivity')
  })

  test.each([
    ['a command separator', 'org.abueloos.os; reboot'],
    ['a substitution', 'org.abueloos.$(reboot)'],
    ['backticks', 'org.abueloos.`reboot`'],
    ['a pipe', 'org.abueloos.os|sh'],
    ['a space', 'org.abueloos os'],
    ['a newline', 'org.abueloos.os\nreboot'],
    ['a quote', "org.abueloos.os'"],
    ['a single segment', 'abueloos'],
    ['an empty name', ''],
    ['a leading dash', '-org.abueloos.os'],
  ])('refuses a package with %s', (_name, packageName) => {
    const build = (): unknown => buildInstallCommands({ package: packageName, adminReceiver: `${packageName}/.Receiver` })
    expect(build).toThrow(InstallerError)
    expect(() => packagePathCommand(packageName)).toThrow(InstallerError)
  })

  test.each([
    ['a receiver of another package', 'com.evil.app/.Receiver'],
    ['a command after the receiver', 'org.abueloos.os/.Receiver; reboot'],
    ['a substitution in the class', 'org.abueloos.os/.$(reboot)'],
    ['an inner class with $', 'org.abueloos.os/.Outer$Inner'],
    ['no class at all', 'org.abueloos.os/'],
    ['no slash', 'org.abueloos.os.Receiver'],
    ['a prefix trick', 'org.abueloos.osx/.Receiver'],
  ])('refuses an admin receiver that is %s', (_name, adminReceiver) => {
    expect(() => buildInstallCommands({ package: 'org.abueloos.os', adminReceiver })).toThrow(InstallerError)
  })

  test('accepts a fully qualified receiver', () => {
    const commands = buildInstallCommands({ package: 'org.abueloos.os', adminReceiver: 'org.abueloos.os/org.abueloos.os.Admin' })
    expect(commands.setDeviceOwner).toBe('dpm set-device-owner org.abueloos.os/org.abueloos.os.Admin')
  })
})

describe('parseApkManifest', () => {
  test('accepts the published manifest shape', () => {
    expect(parseApkManifest(MANIFEST)).toEqual(MANIFEST)
  })

  test.each([
    ['an unsafe package', { package: 'org.abueloos.os;id' }],
    ['a receiver from another package', { adminReceiver: 'com.evil/.Receiver' }],
    ['another well-formed app', { package: 'com.evil.launcher', adminReceiver: 'com.evil.launcher/.Admin' }],
    ['another receiver of the same app', { adminReceiver: 'org.abueloos.os/.OtherReceiver' }],
    ['a signing certificate that is not a SHA-256', { signingCertSha256: 'THROWAWAY' }],
    ['a short hash', { sha256: 'abc123' }],
    ['a hash that is not hex', { sha256: 'z'.repeat(64) }],
    ['a size of zero', { size: 0 }],
    ['a size that is not an integer', { size: 10.5 }],
    ['a size given as text', { size: '1321361' }],
    ['a missing field', { sourceCommit: undefined }],
  ])('rejects %s', (_name, change) => {
    expect(() => parseApkManifest({ ...MANIFEST, ...change })).toThrow()
  })
})

describe('which app and which build the installer accepts', () => {
  const CERT = 'ab'.repeat(32)

  test('the manifest is pinned to AbueloOS and its admin receiver', () => {
    expect(ABUELOOS_PACKAGE).toBe('org.abueloos.os')
    expect(ABUELOOS_ADMIN_RECEIVER).toBe('org.abueloos.os/.AbueloDeviceAdminReceiver')
  })

  test('a manifest may carry the SHA-256 of its signing certificate', () => {
    expect(parseApkManifest({ ...MANIFEST, signingCertSha256: CERT }).signingCertSha256).toBe(CERT)
  })

  test('only the pinned certificate is an official build; without a pin nothing is', () => {
    expect(isOfficialBuild({ signingCertSha256: CERT }, CERT)).toBe(true)
    expect(isOfficialBuild({ signingCertSha256: CERT.toUpperCase() }, CERT)).toBe(true)
    expect(isOfficialBuild({ signingCertSha256: 'cd'.repeat(32) }, CERT)).toBe(false)
    expect(isOfficialBuild({}, CERT)).toBe(false)
    expect(isOfficialBuild({ signingCertSha256: CERT }, null)).toBe(false)
  })

  test('the official key is pinned and the shipped manifest is publishable', () => {
    expect(OFFICIAL_SIGNING_CERT_SHA256).toMatch(/^[0-9a-f]{64}$/)
    const shipped = parseApkManifest(
      JSON.parse(readFileSync(new URL('../../public/apk/abueloos.apk.json', import.meta.url), 'utf8')),
    )
    expect(isOfficialBuild(shipped, OFFICIAL_SIGNING_CERT_SHA256)).toBe(true)
    expect(() => assertPublishableApk(shipped, { isDevBuild: false })).not.toThrow()
  })

  test('a published page refuses an APK that is not the official build; a dev page accepts it', () => {
    const prototype = { ...MANIFEST, signing: 'THROWAWAY-LOCAL-KEY (prototype only, never publish)' }
    expect(() => assertPublishableApk(prototype, { isDevBuild: true })).not.toThrow()
    let refusal: unknown
    try {
      assertPublishableApk(prototype, { isDevBuild: false })
    } catch (error) {
      refusal = error
    }
    expect(refusal).toBeInstanceOf(InstallerError)
    expect(refusal).toMatchObject({ code: 'apk_unofficial_build' })
    // A relabelled manifest does not get through either: only the pinned certificate counts.
    expect(() => assertPublishableApk({ ...MANIFEST, signing: 'official' }, { isDevBuild: false })).toThrow(InstallerError)
    expect(() =>
      assertPublishableApk({ ...MANIFEST, signingCertSha256: CERT }, { isDevBuild: false, officialCertSha256: CERT }),
    ).not.toThrow()
  })
})
