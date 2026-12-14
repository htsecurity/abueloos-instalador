import { describe, expect, test } from 'vitest'
import type { DeviceOwnerFailureReason } from '../core/types'
import { en } from '../i18n/en'
import { es } from '../i18n/es'
import { UNKNOWN_VALUE } from '../core/preflight'
import { errorCopyFor } from './error-copy'
import { canRetryInstall } from './state'

const DICTIONARIES = [
  ['es', es],
  ['en', en],
] as const

const FACTORY_RESET = /restablece el móvil de fábrica|factory reset the phone/i
const ACCOUNTS = /cuenta|account/i
const text = (copy: { body: string; tips: readonly string[] }): string => [copy.body, ...copy.tips].join('\n')

describe.each(DICTIONARIES)('device owner failure copy (%s)', (_language, t) => {
  test('accounts on the phone: offers the simple app without erasing the phone', () => {
    const copy = errorCopyFor(t, { code: 'device_owner_failed', reason: 'has_accounts' })
    expect(text(copy)).toMatch(ACCOUNTS)
    expect(text(copy)).not.toMatch(FACTORY_RESET)
    expect(text(copy)).toMatch(/mantener tus cuentas|keep your accounts/)
  })

  test.each<DeviceOwnerFailureReason>(['other', 'unknown_admin', 'shell_restricted', 'account_check_not_ready'])(
    '%s never tells the person to factory reset',
    (reason) => {
      expect(text(errorCopyFor(t, { code: 'device_owner_failed', reason }))).not.toMatch(FACTORY_RESET)
    },
  )

  test('a maker that blocks dpm from USB debugging: names the Xiaomi security toggle and the retry', () => {
    const copy = errorCopyFor(t, { code: 'device_owner_failed', reason: 'shell_restricted' })
    expect(text(copy)).toMatch(/Depuración USB \(Ajustes de seguridad\)|USB debugging \(Security settings\)/)
    expect(text(copy)).toMatch(/Reintentar|Retry/)
  })

  test('a failure with no known reason gets the cause-neutral copy, not the accounts one', () => {
    const unknown = errorCopyFor(t, { code: 'device_owner_failed' })
    expect(unknown).toBe(errorCopyFor(t, { code: 'device_owner_failed', reason: 'other' }))
    expect(unknown).toBe(t.errors.device_owner_failed)
    expect(unknown.body).not.toMatch(ACCOUNTS)
  })

  test('the reason only matters for device_owner_failed', () => {
    expect(errorCopyFor(t, { code: 'connection_lost', reason: 'has_accounts' })).toBe(t.errors.connection_lost)
  })
})

describe.each(DICTIONARIES)('copy that must not send people the wrong way (%s)', (_language, t) => {
  test('an existing AbueloOS that cannot be replaced: nothing about unlocking, Xiaomi or free space', () => {
    const copy = text(t.errors.apk_incompatible_existing)
    expect(copy).not.toMatch(/Xiaomi|espacio libre|free space|Desbloquea|Unlock/i)
    expect(copy).not.toMatch(FACTORY_RESET)
  })

  test('refused USB access is not explained as another program', () => {
    expect(t.errors.usb_access_denied.title).not.toBe(t.errors.device_busy.title)
    expect(text(t.errors.usb_access_denied)).toMatch(/Windows/)
    expect(text(t.errors.usb_access_denied)).toMatch(/Linux/)
  })

  test('after the authorization timeout the first thing to do is unplug the cable', () => {
    expect(t.errors.unauthorized.tips[0]).toMatch(/Desenchufa|Unplug/)
  })

  test('counts that could not be read do not get "remove them or reset" advice', () => {
    const { has_accounts, extra_users, android_too_old } = t.check.preflight
    for (const copy of [has_accounts, extra_users]) {
      expect(copy.fix(UNKNOWN_VALUE)).not.toBe(copy.fix('2'))
      expect(copy.fix(UNKNOWN_VALUE)).toMatch(/no lo restablezcas|do not reset/i)
    }
    expect(android_too_old.title(UNKNOWN_VALUE)).not.toBe(android_too_old.title('27'))
    expect(android_too_old.fix(UNKNOWN_VALUE)).not.toBe(android_too_old.fix('27'))
  })

  test('the start screen says the installer has only run on an emulator', () => {
    expect(t.start.trialNote).toMatch(/emulador|emulator/)
  })
})

describe('retrying the install', () => {
  test('is offered for failures a second try can fix', () => {
    expect(canRetryInstall('device_owner_failed')).toBe(true)
    expect(canRetryInstall('apk_install_failed')).toBe(true)
  })

  test('is not offered when the phone is gone or when repeating cannot succeed', () => {
    expect(canRetryInstall('connection_lost')).toBe(false)
    expect(canRetryInstall('usb_access_denied')).toBe(false)
    expect(canRetryInstall('apk_incompatible_existing')).toBe(false)
    expect(canRetryInstall('apk_unofficial_build')).toBe(false)
  })
})

describe.each(DICTIONARIES)('web installer recovery (%s)', (_language, t) => {
  test('preserves the app when the signature or version is incompatible', () => {
    const message = text(t.errors.apk_incompatible_existing)
    expect(message).toMatch(/firma|signature/i)
    expect(message).toMatch(/no la desinstales|do not uninstall/i)
    expect(message).not.toMatch(/ordenador|computer/i)
  })

  test('explains how to reload the official page', () => {
    expect(text(t.errors.apk_checksum_mismatch)).toMatch(/recarga la página|reload the page/i)
    expect(t.connect.waitingBody).toMatch(/sin marcar|unchecked/i)
  })
})
