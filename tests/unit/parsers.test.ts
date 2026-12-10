import { describe, expect, test } from 'vitest'
import {
  ACCOUNT_COUNT_UNKNOWN,
  isRoleHolder,
  parseAccountCount,
  parseBatteryPercent,
  parseDeviceOwner,
  parseRoleHolders,
  parseUserCount,
  USER_COUNT_UNKNOWN,
} from '../../src/core/parsers'
import { fixture } from '../support/fixtures'

describe('parseAccountCount', () => {
  test('a wiped phone has 0 accounts', () => {
    expect(parseAccountCount(fixture('dumpsys-account.fresh.txt'))).toBe(0)
  })

  test('two users without accounts still add up to 0', () => {
    expect(parseAccountCount(fixture('dumpsys-account.two-users.txt'))).toBe(0)
  })

  test('adds the accounts of every user', () => {
    expect(parseAccountCount(fixture('dumpsys-account.with-accounts.synthetic.txt'))).toBe(3)
  })

  test('accepts Windows line endings', () => {
    expect(parseAccountCount(fixture('dumpsys-account.fresh.txt').replaceAll('\n', '\r\n'))).toBe(0)
  })

  test('trusts the listed accounts when the summary says fewer', () => {
    const dump = 'User UserInfo{0:Owner:c13}:\n  Accounts: 0\n    Account {name=a, type=b}\n'
    expect(parseAccountCount(dump)).toBe(1)
  })

  test.each([
    ['empty output', ''],
    ['an error instead of a dump', "Can't find service: account\n"],
    ['a permission error', 'Permission Denial: can\'t dump AccountManager from pid=1, uid=2000\n'],
    ['a translated summary', 'Usuario UserInfo{0:Propietario:c13}:\n  Cuentas: 0\n'],
  ])('fails closed on %s', (_name, dump) => {
    expect(parseAccountCount(dump)).toBe(ACCOUNT_COUNT_UNKNOWN)
  })
})

describe('parseDeviceOwner', () => {
  test('no owner on a wiped phone, even though the dump mentions "Device Owner Type"', () => {
    const dump = fixture('dumpsys-device-policy.fresh.txt')
    expect(dump).toContain('Device Owner Type: -1')
    expect(parseDeviceOwner(dump)).toBeNull()
  })

  test('reads the owner package of a provisioned phone', () => {
    expect(parseDeviceOwner(fixture('dumpsys-device-policy.provisioned.txt'))).toBe('org.abueloos.os')
  })

  test('reads another owner', () => {
    const dump = '  Device Owner: \n    admin=ComponentInfo{com.example.mdm/com.example.mdm.Receiver}\n    name=\n'
    expect(parseDeviceOwner(dump)).toBe('com.example.mdm')
  })

  test('falls back to the package line', () => {
    expect(parseDeviceOwner('Device Owner:\n  name=x\n  package=com.example.mdm\n')).toBe('com.example.mdm')
  })

  test('ignores the package when it only appears outside the owner block', () => {
    const dump = 'Enabled Device Admins (User 0):\n  admin=ComponentInfo{org.abueloos.os/org.abueloos.os.R}\n'
    expect(parseDeviceOwner(dump)).toBeNull()
  })

  test('an empty dump has no owner', () => {
    expect(parseDeviceOwner('')).toBeNull()
  })
})

describe('parseUserCount', () => {
  test('one user on a wiped phone', () => {
    expect(parseUserCount(fixture('pm-list-users.fresh.txt'))).toBe(1)
  })

  test('two users after pm create-user', () => {
    expect(parseUserCount(fixture('pm-list-users.two-users.txt'))).toBe(2)
  })

  test('the user name may be translated', () => {
    expect(parseUserCount('Usuarios:\n\tUserInfo{0:Propietario:c13} running\n')).toBe(1)
  })

  test('fails closed when no user can be read', () => {
    expect(parseUserCount('Error: java.lang.SecurityException\n')).toBe(USER_COUNT_UNKNOWN)
  })
})

describe('parseBatteryPercent', () => {
  test('reads the level of the capture', () => {
    expect(parseBatteryPercent(fixture('dumpsys-battery.txt'))).toBe(100)
  })

  test('uses the scale', () => {
    expect(parseBatteryPercent('  level: 30\n  scale: 200\n')).toBe(15)
  })

  test('null when the phone reports nothing', () => {
    expect(parseBatteryPercent("Can't find service: battery\n")).toBeNull()
  })
})

describe('role holders', () => {
  test('the stock launcher holds HOME on a wiped phone', () => {
    expect(parseRoleHolders(fixture('role-home.fresh.txt'))).toEqual(['com.google.android.apps.nexuslauncher'])
    expect(isRoleHolder(fixture('role-home.fresh.txt'), 'org.abueloos.os')).toBe(false)
  })

  test('AbueloOS holds HOME after provisioning', () => {
    expect(isRoleHolder(fixture('role-home.provisioned.txt'), 'org.abueloos.os')).toBe(true)
  })

  test('several holders are separated by semicolons', () => {
    expect(parseRoleHolders('a.b;org.abueloos.os\r\n')).toEqual(['a.b', 'org.abueloos.os'])
  })

  test('a longer package name is not a match', () => {
    expect(isRoleHolder('org.abueloos.os.fake\n', 'org.abueloos.os')).toBe(false)
  })

  test('no holder at all', () => {
    expect(parseRoleHolders('\n')).toEqual([])
  })
})
