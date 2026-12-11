import { describe, expect, test } from 'vitest'
import { preflight } from '../../src/core'
import type { DeviceInfo } from '../../src/core'

const MANIFEST = { package: 'org.abueloos.os' }
const READY: DeviceInfo = {
  serial: 'FAKE123',
  manufacturer: 'motorola',
  model: 'moto g24',
  androidRelease: '14',
  sdk: 34,
  accountCount: 0,
  deviceOwnerPackage: null,
  userCount: 1,
  extraUsers: [],
  batteryPercent: 80,
  abueloosInstalled: false,
}

describe('preflight', () => {
  test('a clean phone has no issues', () => {
    expect(preflight(READY, MANIFEST)).toEqual([])
  })

  test('Android 8.1 (sdk 27) is too old, Android 9 (sdk 28) is fine', () => {
    expect(preflight({ ...READY, sdk: 27 }, MANIFEST)).toEqual([{ code: 'android_too_old', severity: 'block', value: '27' }])
    expect(preflight({ ...READY, sdk: 28 }, MANIFEST)).toEqual([])
  })

  test('accounts block', () => {
    expect(preflight({ ...READY, accountCount: 3 }, MANIFEST)).toEqual([{ code: 'has_accounts', severity: 'block', value: '3' }])
  })

  test('accounts that could not be read block too', () => {
    expect(preflight({ ...READY, accountCount: -1 }, MANIFEST)).toEqual([
      { code: 'has_accounts', severity: 'block', value: 'unknown' },
    ])
  })

  test('another device owner blocks', () => {
    expect(preflight({ ...READY, deviceOwnerPackage: 'com.example.mdm' }, MANIFEST)).toEqual([
      { code: 'other_device_owner', severity: 'block', value: 'com.example.mdm' },
    ])
  })

  test('a second user blocks, and so does an unreadable user list', () => {
    expect(preflight({ ...READY, userCount: 2 }, MANIFEST)).toEqual([{ code: 'extra_users', severity: 'block', value: '2' }])
    expect(preflight({ ...READY, userCount: -1 }, MANIFEST)).toEqual([
      { code: 'extra_users', severity: 'block', value: 'unknown' },
    ])
  })

  test('already provisioned is good news, and accounts added later no longer block', () => {
    const provisioned = { ...READY, deviceOwnerPackage: 'org.abueloos.os', accountCount: 1, abueloosInstalled: true }
    expect(preflight(provisioned, MANIFEST)).toEqual([
      { code: 'already_provisioned', severity: 'info', value: 'org.abueloos.os' },
    ])
  })

  test('low battery only warns; 20 % is enough; unknown battery is not an issue', () => {
    expect(preflight({ ...READY, batteryPercent: 19 }, MANIFEST)).toEqual([{ code: 'low_battery', severity: 'warn', value: '19' }])
    expect(preflight({ ...READY, batteryPercent: 20 }, MANIFEST)).toEqual([])
    expect(preflight({ ...READY, batteryPercent: null }, MANIFEST)).toEqual([])
  })

  test('reports every problem at once', () => {
    const issues = preflight({ ...READY, sdk: 26, accountCount: 1, userCount: 2, batteryPercent: 5 }, MANIFEST)
    expect(issues.map((issue) => issue.code)).toEqual(['android_too_old', 'has_accounts', 'extra_users', 'low_battery'])
  })
})
