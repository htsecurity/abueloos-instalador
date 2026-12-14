import { createHash } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import { inspectDevice, InstallerError, runInstall, STEP_ORDER } from '../../src/core'
import type { ApkManifest, StepEvent, StepId, StepStatus } from '../../src/core'
import { fakePhone } from '../support/fake-session'
import type { FakePhoneOptions } from '../support/fake-session'
import { fixture } from '../support/fixtures'

const APK = new Uint8Array(4096).map((_, index) => index % 256)
const MANIFEST: ApkManifest = {
  package: 'org.abueloos.os',
  adminReceiver: 'org.abueloos.os/.AbueloDeviceAdminReceiver',
  sourceRepo: 'https://github.com/htsecurity/movil-abuelos',
  sourceCommit: '130155db87ba64857cf2929635fcaf20f90c1257',
  signing: 'test key',
  sha256: createHash('sha256').update(APK).digest('hex'),
  size: APK.byteLength,
}
const SET_OWNER = 'dpm set-device-owner org.abueloos.os/.AbueloDeviceAdminReceiver'
const ADD_HOME = 'cmd role add-role-holder --user 0 android.app.role.HOME org.abueloos.os 0'
const HOME_HOLDERS = 'cmd role get-role-holders --user 0 android.app.role.HOME'
const NOW = 1796878669133
const failed = (stderr: string): { exitCode: number; stderr: string } => ({ exitCode: 255, stderr })

async function install(options: FakePhoneOptions = {}, apk: Uint8Array = APK) {
  const phone = fakePhone(options)
  const events: StepEvent[] = []
  const sleeps: number[] = []
  const report = await runInstall(phone.session, apk, MANIFEST, (event) => events.push(event), {
    mode: 'provision',
    sleep: (ms) => {
      sleeps.push(ms)
      return Promise.resolve()
    },
    now: () => NOW,
  })
  return { ...phone, events, sleeps, report }
}

/** The status changes of each step, in order (log and progress events repeat the status and are folded). */
function transitions(events: readonly StepEvent[]): Partial<Record<StepId, StepStatus[]>> {
  const result: Partial<Record<StepId, StepStatus[]>> = {}
  for (const event of events) {
    const seen = result[event.stepId] ?? []
    if (seen.at(-1) !== event.status) result[event.stepId] = [...seen, event.status]
  }
  return result
}

describe('install or update without changing the phone setup', () => {
  const accounts = { stdout: fixture('dumpsys-account.with-accounts.synthetic.txt') }
  const profiles = { stdout: fixture('pm-list-users.two-users.txt') }
  const owner = fixture('dumpsys-device-policy.provisioned.txt')
  const path = 'pm path --user current org.abueloos.os'

  test('preserves accounts, other users and settings by default, even on a fresh install', async () => {
    const phone = fakePhone({ replies: { 'dumpsys account': accounts, 'pm list users': profiles } })
    const events: StepEvent[] = []
    const result = await runInstall(phone.session, APK, MANIFEST, event => events.push(event))
    expect(result).toMatchObject({ ok: true, mode: 'preserve', deviceOwnerConfirmed: false, homeRoleConfirmed: false })
    expect(result.device.abueloosInstalled).toBe(true)
    expect(phone.installedApks).toHaveLength(1)
    expect(Object.keys(transitions(events))).toEqual(['download_apk', 'install_apk', 'verify'])
    expect(phone.commands.every(command => /^(getprop |dumpsys |pm (list users|path )|cmd role get-role-holders )/.test(command))).toBe(true)
  })

  test('Android 10 verifies packages and HOME without pm path --user current or role queries', async () => {
    const phone = fakePhone({ replies: {
      'getprop ro.build.version.sdk': { stdout: '29' },
      'am get-current-user': { stdout: '0\n' },
      [path]: { exitCode: 1 },
      'pm path --user 0 org.abueloos.os': { stdout: 'package:/data/app/base.apk' },
      [HOME_HOLDERS]: { stdout: 'Unknown command: get-role-holders' },
      'cmd package resolve-activity --brief --user 0 -a android.intent.action.MAIN -c android.intent.category.HOME':
        { stdout: 'priority=0 isDefault=true\norg.abueloos.os/.HomeActivity\n' },
    } })
    const result = await runInstall(phone.session, APK, MANIFEST, () => undefined)
    expect(result).toMatchObject({ ok: true, mode: 'preserve', homeRoleConfirmed: true })
  })

  test.each(['10', '0; id', ''])('never assumes the main profile for active user %s', async user => {
    const phone = fakePhone({ replies: {
      'getprop ro.build.version.sdk': { stdout: '29' },
      'am get-current-user': { stdout: user },
      [path]: { exitCode: 1 },
      'pm path --user 10 org.abueloos.os': { stdout: 'package:/data/app/base.apk' },
    } })
    const info = await inspectDevice(phone.session)
    expect(info.abueloosInstalled).toBe(user === '10')
    expect(phone.commands.join('\n')).not.toMatch(/--user 0 |; id/)
  })

  test('a managed phone gets only the update without provisioning again', async () => {
    const phone = fakePhone({ replies: {
      'dumpsys account': accounts, 'dumpsys device_policy': { stdout: owner },
      [path]: { stdout: 'package:/data/app/base.apk' },
      [HOME_HOLDERS]: { stdout: fixture('role-home.provisioned.txt') },
    } })
    const result = await runInstall(phone.session, APK, MANIFEST, () => undefined, { mode: 'preserve' })
    expect(result).toMatchObject({ ok: true, deviceOwnerConfirmed: true, homeRoleConfirmed: true })
    expect(phone.commands.join('\n')).not.toMatch(/set-device-owner|add-role-holder|settings put|appops set|am start|pm clear|remove-user/)
  })

  test.each(['UPDATE_INCOMPATIBLE', 'VERSION_DOWNGRADE'])('never uninstalls after %s', async reason => {
    const phone = fakePhone({ installError: new Error('INSTALL_FAILED_' + reason) })
    const result = await runInstall(phone.session, APK, MANIFEST, () => undefined)
    expect(result.error?.code).toBe('apk_incompatible_existing')
    expect(phone.commands.join('\n')).not.toMatch(/uninstall|pm clear|remove-user|set-device-owner/)
  })

  test('an unrelated owner, old Android and bad download still block the install', async () => {
    const cases: FakePhoneOptions[] = [
      { replies: { 'dumpsys device_policy': { stdout: owner.replaceAll(MANIFEST.package, 'com.other.mdm') } } },
      { replies: { 'getprop ro.build.version.sdk': { stdout: '27' } } },
    ]
    for (const options of cases) {
      const phone = fakePhone(options)
      const result = await runInstall(phone.session, APK, MANIFEST, () => undefined)
      expect(result.error?.code).toBe('preflight_blocked')
      expect(phone.installedApks).toHaveLength(0)
    }
    const phone = fakePhone()
    const blocked = await runInstall(phone.session, APK.slice(1), MANIFEST, () => undefined)
    expect(blocked.error?.code).toBe('apk_checksum_mismatch')
    expect(phone.installedApks).toHaveLength(0)
  })

  test('does not claim success if the package is missing or ownership changes', async () => {
    const cases: FakePhoneOptions[] = [
      { replies: { [path]: { exitCode: 1 } } },
      { replies: { 'dumpsys device_policy': (_, n) => ({ stdout: n === 1 ? owner : '' }) } },
    ]
    for (const options of cases) {
      const phone = fakePhone(options)
      const result = await runInstall(phone.session, APK, MANIFEST, () => undefined)
      expect(result.ok).toBe(false)
      expect(result.steps.verify).toBe('failed')
    }
  })
})

describe('runInstall on a clean phone', () => {
  test('runs the steps of provision_phone.sh in order and reports success', async () => {
    const { report, commands, installedApks, events } = await install()

    expect(report.error).toBeUndefined()
    expect(report.ok).toBe(true)
    expect(report.deviceOwnerConfirmed).toBe(true)
    expect(report.homeRoleConfirmed).toBe(true)
    expect(report.device).toMatchObject({ deviceOwnerPackage: 'org.abueloos.os', abueloosInstalled: true, serial: 'FAKE123' })
    expect(Object.keys(report.steps)).toEqual([...STEP_ORDER])
    expect(new Set(Object.values(report.steps))).toEqual(new Set(['ok']))
    expect(installedApks).toEqual([APK])

    const afterInspection = commands.slice(commands.indexOf('dumpsys device_policy', 9))
    expect(afterInspection.slice(0, 29)).toEqual([
      'dumpsys device_policy',
      SET_OWNER,
      'dumpsys device_policy',
      'cmd overlay enable com.android.internal.systemui.navbar.threebutton',
      ADD_HOME,
      'cmd role add-role-holder --user 0 android.app.role.DIALER org.abueloos.os 0',
      'cmd role add-role-holder --user 0 android.app.role.CALL_SCREENING org.abueloos.os 0',
      HOME_HOLDERS,
      'appops set org.abueloos.os WRITE_SETTINGS allow',
      'appops set org.abueloos.os SCHEDULE_EXACT_ALARM allow',
      'cmd notification allow_dnd org.abueloos.os',
      'dumpsys deviceidle whitelist +org.abueloos.os',
      'locksettings set-disabled true',
      'settings put system screen_off_timeout 120000',
      'settings put system screen_brightness_mode 0',
      'settings put system screen_brightness 185',
      'settings put global window_animation_scale 0.5',
      'settings put global transition_animation_scale 0.5',
      'settings put global animator_duration_scale 0.5',
      'settings put global airplane_mode_radios bluetooth,uwb,wimax',
      'settings put secure volume_hush_gesture 0',
      `am broadcast -a org.abueloos.os.SYNC_TIME -n org.abueloos.os/.AbueloDeviceAdminReceiver --el epoch_ms ${NOW.toString()}`,
      'cmd appops set com.motorola.moto POST_NOTIFICATION ignore',
      'cmd appops set com.motorola.actions POST_NOTIFICATION ignore',
      'cmd appops set com.motorola.genie POST_NOTIFICATION ignore',
      'cmd appops set com.google.android.youtube POST_NOTIFICATION ignore',
      'cmd appops set com.google.android.apps.photos POST_NOTIFICATION ignore',
      'input keyevent KEYCODE_WAKEUP',
      'am start -n org.abueloos.os/.HomeActivity',
    ])
    expect(events.map((event) => event.stepId).filter((id, index, all) => all[index - 1] !== id)).toEqual([...STEP_ORDER])
  })

  test('every step goes running -> ok and logs each command with its output', async () => {
    const { events } = await install()
    const changes = transitions(events)
    for (const stepId of STEP_ORDER) expect(changes[stepId], stepId).toEqual(['running', 'ok'])

    const log = events.flatMap((event) => (event.logLine ? [event.logLine] : []))
    expect(log).toContain(`$ ${SET_OWNER} -> Success: Device owner set to package org.abueloos.os/.AbueloDeviceAdminReceiver`)
    expect(log).toContain('$ dumpsys device_policy -> Device Owner: org.abueloos.os')
    expect(log).toContain(`$ ${HOME_HOLDERS} -> org.abueloos.os`)
    const progress = events.filter((event) => event.stepId === 'install_apk' && event.progress !== undefined)
    expect(progress.map((event) => event.progress)).toEqual([0.5, 1])
  })

  test('is read-only until the preflight has passed', async () => {
    const phone = fakePhone()
    await inspectDevice(phone.session)
    expect(phone.commands.every((command) => /^(getprop|dumpsys (account|device_policy|battery|user)|pm (list users|path))/.test(command))).toBe(true)
  })
})

describe('runInstall: device owner', () => {
  test('already provisioned: skips set-device-owner and still runs the rest', async () => {
    const provisioned = fixture('dumpsys-device-policy.provisioned.txt')
    const { report, commands, installedApks } = await install({ replies: { 'dumpsys device_policy': { stdout: provisioned } } })

    expect(report.ok).toBe(true)
    expect(report.steps.device_owner).toBe('ok')
    expect(commands).not.toContain(SET_OWNER)
    expect(installedApks).toHaveLength(1)
    expect(commands).toContain(ADD_HOME)
    expect(commands).toContain('am start -n org.abueloos.os/.HomeActivity')
  })

  test('a refusal aborts: later steps stay pending and the detail names the cause', async () => {
    const refusal = failed(fixture('dpm-set-device-owner.several-users.txt'))
    const { report, commands, events } = await install({ replies: { [SET_OWNER]: refusal } })

    expect(report.ok).toBe(false)
    expect(report.error).toBeInstanceOf(InstallerError)
    expect(report.error?.code).toBe('device_owner_failed')
    expect(report.error?.detail).toMatch(/^extra_users: /)
    expect(report.error?.reason).toBe('extra_users')
    expect(report.steps).toMatchObject({ install_apk: 'ok', device_owner: 'failed', three_button_nav: 'pending', verify: 'pending' })
    expect(report.deviceOwnerConfirmed).toBe(false)
    expect(commands).not.toContain(ADD_HOME)
    expect(transitions(events).device_owner).toEqual(['running', 'failed'])
  })

  test('several users: the log lists the users the phone admits to', async () => {
    const refusal = failed(fixture('dpm-set-device-owner.several-users.txt'))
    let preflightDone = false
    const { events } = await install({
      replies: {
        [SET_OWNER]: () => {
          preflightDone = true
          return refusal
        },
        'dumpsys user': () => ({ stdout: preflightDone ? fixture('dumpsys-user.clone-and-second.txt') : '' }),
      },
    })
    const logs = events.flatMap((event) => (event.logLine === undefined ? [] : [event.logLine]))
    expect(logs).toContainEqual(expect.stringMatching(/users seen .*10 profile\.CLONE clone, 11 full\.SECONDARY test/))
  })

  test('"admin which is being removed" right after a refusal: waits 3 s and tries again', async () => {
    let owner = false
    const { report, commands, sleeps } = await install({
      replies: {
        [SET_OWNER]: (_command, call) => {
          if (call === 1) return failed(fixture('dpm-set-device-owner.admin-being-removed.txt'))
          owner = true
          return { stdout: fixture('dpm-set-device-owner.success.txt') }
        },
        'dumpsys device_policy': () => ({
          stdout: fixture(owner ? 'dumpsys-device-policy.provisioned.txt' : 'dumpsys-device-policy.fresh.txt'),
        }),
      },
    })
    expect(report.ok).toBe(true)
    expect(commands.filter((command) => command === SET_OWNER)).toHaveLength(2)
    expect(sleeps[0]).toBe(3000)
  })

  test('"success" that the policy dump does not confirm is a failure', async () => {
    const { report } = await install({
      replies: {
        [SET_OWNER]: { stdout: 'Success: Device owner set\n' },
        'dumpsys device_policy': { stdout: fixture('dumpsys-device-policy.fresh.txt') },
      },
    })
    expect(report.ok).toBe(false)
    expect(report.error?.code).toBe('device_owner_failed')
    expect(report.error?.reason).toBe('other')
    expect(report.steps.device_owner).toBe('failed')
  })

  test('a maker that blocks dpm from USB debugging (documented MIUI answer) is shell_restricted, without retries', async () => {
    const refusal = failed(fixture('dpm-set-device-owner.miui-security.synthetic.txt'))
    const { report, commands, sleeps } = await install({ replies: { [SET_OWNER]: refusal } })
    expect(report.error?.code).toBe('device_owner_failed')
    expect(report.error?.reason).toBe('shell_restricted')
    expect(report.error?.detail).toContain('MANAGE_DEVICE_ADMINS')
    expect(commands.filter((command) => command === SET_OWNER)).toHaveLength(1)
    expect(sleeps).toEqual([])
  })

  test('owner confirmed after dpm but gone at the final check: device_owner_failed with reason other', async () => {
    const { report } = await install({
      replies: {
        // Reads: preflight, before dpm, after dpm (confirmed), final verify (gone again).
        'dumpsys device_policy': (_command, call) => ({
          stdout: fixture(call === 3 ? 'dumpsys-device-policy.provisioned.txt' : 'dumpsys-device-policy.fresh.txt'),
        }),
      },
    })
    expect(report.ok).toBe(false)
    expect(report.error?.code).toBe('device_owner_failed')
    expect(report.error?.reason).toBe('other')
    expect(report.steps.verify).toBe('failed')
  })

  test('just-booted phone: retries while dpm blames accounts and the phone lists none', async () => {
    const warmingUp = failed(fixture('dpm-set-device-owner.accounts.txt'))
    let owner = false
    const { report, commands, sleeps } = await install({
      replies: {
        [SET_OWNER]: (_command, call) => {
          if (call < 3) return warmingUp
          owner = true
          return { stdout: fixture('dpm-set-device-owner.success.txt') }
        },
        'dumpsys device_policy': () => ({
          stdout: fixture(owner ? 'dumpsys-device-policy.provisioned.txt' : 'dumpsys-device-policy.fresh.txt'),
        }),
      },
    })
    expect(report.ok).toBe(true)
    expect(commands.filter((command) => command === SET_OWNER)).toHaveLength(3)
    expect(sleeps).toEqual([5000, 5000])
  })

  test('just-booted Android 17: a retry that only says "already an admin" is still the warm-up, not a failure', async () => {
    // Seen on the API 37 emulator: the first refused attempt leaves AbueloOS as active admin, and some of the
    // next attempts print only that notice (exit 255) without the accounts exception.
    const warmingUp = failed(fixture('dpm-set-device-owner.accounts.txt'))
    const leftoverAdmin = failed(fixture('dpm-set-device-owner.leftover-admin.txt'))
    let owner = false
    const { report, commands } = await install({
      replies: {
        [SET_OWNER]: (_command, call) => {
          if (call === 1) return warmingUp
          if (call < 4) return leftoverAdmin
          owner = true
          return { stdout: fixture('dpm-set-device-owner.success.txt') }
        },
        'dumpsys device_policy': () => ({
          stdout: fixture(owner ? 'dumpsys-device-policy.provisioned.txt' : 'dumpsys-device-policy.fresh.txt'),
        }),
      },
    })
    expect(report.error).toBeUndefined()
    expect(report.ok).toBe(true)
    expect(commands.filter((command) => command === SET_OWNER)).toHaveLength(4)
  })

  test('the "already an admin" notice alone never becomes a retry loop when the phone really lists accounts', async () => {
    let accountReads = 0
    const { report, commands } = await install({
      replies: {
        [SET_OWNER]: failed(fixture('dpm-set-device-owner.leftover-admin.txt')),
        'dumpsys account': () => {
          accountReads += 1
          return { stdout: fixture(accountReads === 1 ? 'dumpsys-account.fresh.txt' : 'dumpsys-account.with-accounts.synthetic.txt') }
        },
      },
    })
    expect(report.ok).toBe(false)
    expect(report.error?.code).toBe('device_owner_failed')
    expect(commands.filter((command) => command === SET_OWNER)).toHaveLength(1)
  })

  test('gives up after a bounded number of retries', async () => {
    const { report, commands } = await install({ replies: { [SET_OWNER]: failed(fixture('dpm-set-device-owner.accounts.txt')) } })
    expect(report.ok).toBe(false)
    expect(report.error?.detail).toMatch(/^has_accounts: /)
    // The phone listed 0 accounts every time: this is not the "remove your accounts" case.
    expect(report.error?.reason).toBe('account_check_not_ready')
    expect(commands.filter((command) => command === SET_OWNER)).toHaveLength(8)
  })

  test('does not retry when the phone really lists accounts', async () => {
    let accountReads = 0
    const { report, commands } = await install({
      replies: {
        [SET_OWNER]: failed(fixture('dpm-set-device-owner.accounts.txt')),
        // Clean when the preflight looks, an account when the failed step looks again.
        'dumpsys account': () => {
          accountReads += 1
          return { stdout: fixture(accountReads === 1 ? 'dumpsys-account.fresh.txt' : 'dumpsys-account.with-accounts.synthetic.txt') }
        },
      },
    })
    expect(report.error?.code).toBe('device_owner_failed')
    expect(report.error?.reason).toBe('has_accounts')
    expect(commands.filter((command) => command === SET_OWNER)).toHaveLength(1)
  })
})

describe('runInstall: tolerance', () => {
  test('a refused APK aborts before anything is changed on the phone', async () => {
    const { report, commands } = await install({ installError: new Error('Failure [INSTALL_FAILED_INSUFFICIENT_STORAGE]') })
    expect(report.ok).toBe(false)
    expect(report.error?.code).toBe('apk_install_failed')
    expect(report.error?.detail).toContain('INSTALL_FAILED_INSUFFICIENT_STORAGE')
    expect(report.steps).toMatchObject({ download_apk: 'ok', install_apk: 'failed', device_owner: 'pending' })
    expect(commands).not.toContain(SET_OWNER)
  })

  // Hand-written refusals (standard package-manager tokens), not captures from a phone.
  test.each([
    ['signed with another key', new Error('Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE: Existing package org.abueloos.os signatures do not match newer version; ignoring!]')],
    ['a newer build on the phone', new Error('Failure [INSTALL_FAILED_VERSION_DOWNGRADE: Downgrade detected]')],
    ['the same refusal as the transport reports it', new InstallerError('apk_install_failed', 'Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE]')],
  ])('an AbueloOS this page cannot replace (%s) is apk_incompatible_existing', async (_name, installError) => {
    const { report, commands } = await install({ installError })
    expect(report.ok).toBe(false)
    expect(report.error?.code).toBe('apk_incompatible_existing')
    expect(report.error?.detail).toContain('INSTALL_FAILED_')
    expect(report.steps).toMatchObject({ install_apk: 'failed', device_owner: 'pending' })
    expect(commands).not.toContain(SET_OWNER)
  })

  test('bytes that do not match the manifest are never sent to the phone', async () => {
    const tampered = APK.slice()
    tampered[0] = 0xff
    const { report, installedApks } = await install({}, tampered)
    expect(report.error?.code).toBe('apk_checksum_mismatch')
    expect(report.steps).toMatchObject({ download_apk: 'failed', install_apk: 'pending' })
    expect(installedApks).toHaveLength(0)
  })

  test('best-effort commands that fail only warn, and the install goes on', async () => {
    const { report } = await install({
      replies: {
        'cmd overlay enable com.android.internal.systemui.navbar.threebutton': failed('overlay not found'),
        'cmd notification allow_dnd org.abueloos.os': failed('nope'),
        'locksettings set-disabled true': failed('nope'),
        'cmd appops set com.google.android.youtube POST_NOTIFICATION ignore': failed('Error: something else'),
        'am start -n org.abueloos.os/.HomeActivity': { stdout: 'Error type 3\nError: Activity class does not exist.\n' },
      },
    })
    expect(report.ok).toBe(true)
    expect(report.steps).toEqual({
      download_apk: 'ok',
      install_apk: 'ok',
      device_owner: 'ok',
      three_button_nav: 'warn',
      roles: 'ok',
      special_permissions: 'warn',
      system_settings: 'warn',
      mute_factory_notifications: 'warn',
      launch: 'warn',
      verify: 'ok',
    })
  })

  test('factory apps that are not on the phone are not a warning (real appops answer)', async () => {
    const notInstalled = (app: string) => failed(`Error: No UID for ${app} in user 0\n`)
    const { report } = await install({
      replies: {
        'cmd appops set com.motorola.moto POST_NOTIFICATION ignore': notInstalled('com.motorola.moto'),
        'cmd appops set com.motorola.actions POST_NOTIFICATION ignore': notInstalled('com.motorola.actions'),
        'cmd appops set com.motorola.genie POST_NOTIFICATION ignore': notInstalled('com.motorola.genie'),
      },
    })
    expect(report.steps.mute_factory_notifications).toBe('ok')
  })

  test('HOME role: checks, waits 3 s and retries once', async () => {
    let attempts = 0
    const { report, commands, sleeps } = await install({
      replies: {
        [ADD_HOME]: () => {
          attempts += 1
          return attempts === 1 ? failed('') : {}
        },
        [HOME_HOLDERS]: () => ({ stdout: fixture(attempts >= 2 ? 'role-home.provisioned.txt' : 'role-home.fresh.txt') }),
      },
    })
    expect(commands.filter((command) => command === ADD_HOME)).toHaveLength(2)
    expect(sleeps).toEqual([3000])
    expect(report.steps.roles).toBe('ok')
    expect(report.homeRoleConfirmed).toBe(true)
    expect(report.steps.verify).toBe('ok')
  })

  test('a role other than HOME that is refused is a warning', async () => {
    const { report } = await install({
      replies: { 'cmd role add-role-holder --user 0 android.app.role.CALL_SCREENING org.abueloos.os 0': failed('nope') },
    })
    expect(report.steps.roles).toBe('warn')
    expect(report.ok).toBe(true)
  })

  test('HOME role never granted: a warning, not a failure (AbueloOS claims it itself as device owner)', async () => {
    const { report, commands } = await install({ replies: { [HOME_HOLDERS]: { stdout: fixture('role-home.fresh.txt') } } })
    expect(commands.filter((command) => command === ADD_HOME)).toHaveLength(2)
    expect(report.ok).toBe(true)
    expect(report.homeRoleConfirmed).toBe(false)
    expect(report.steps).toMatchObject({ roles: 'warn', verify: 'warn' })
  })

  test('a lost connection aborts with connection_lost instead of warning', async () => {
    const { report, commands } = await install({ disconnectAt: 'appops set org.abueloos.os WRITE_SETTINGS' })
    expect(report.ok).toBe(false)
    expect(report.error?.code).toBe('connection_lost')
    expect(report.steps).toMatchObject({ roles: 'ok', special_permissions: 'failed', system_settings: 'pending' })
    expect(commands).not.toContain('locksettings set-disabled true')
  })
})

describe('runInstall: refusals', () => {
  test('a phone that fails the preflight is not touched', async () => {
    const { report, commands, installedApks, events } = await install({
      replies: { 'pm list users': { stdout: fixture('pm-list-users.two-users.txt') } },
    })
    expect(report.ok).toBe(false)
    expect(report.error?.code).toBe('preflight_blocked')
    expect(report.error?.detail).toBe('extra_users=2')
    expect(new Set(Object.values(report.steps))).toEqual(new Set(['pending']))
    expect(installedApks).toHaveLength(0)
    expect(commands).not.toContain(SET_OWNER)
    expect(events).toEqual([])
  })

  test('an unreadable account list blocks (fail closed)', async () => {
    const { report } = await install({ replies: { 'dumpsys account': { stdout: "Can't find service: account\n" } } })
    expect(report.error?.code).toBe('preflight_blocked')
    expect(report.error?.detail).toBe('has_accounts=unknown')
  })

  test('an unsafe manifest is rejected before any command reaches the phone', async () => {
    const phone = fakePhone()
    const unsafe = { ...MANIFEST, package: 'org.abueloos.os; reboot', adminReceiver: 'org.abueloos.os; reboot/.R' }
    await expect(runInstall(phone.session, APK, unsafe, () => undefined)).rejects.toBeInstanceOf(InstallerError)
    expect(phone.commands).toEqual([])
  })
})
