import { describe, expect, test } from 'vitest'
import { classifyDeviceOwnerFailure, describeDeviceOwnerFailure } from '../../src/core/dpm-errors'
import { formatLogLine } from '../../src/core/step-tracker'
import { fixture } from '../support/fixtures'

describe('dpm set-device-owner failures', () => {
  test.each([
    ['dpm-set-device-owner.accounts.txt', 'has_accounts'],
    ['dpm-set-device-owner.several-users.txt', 'extra_users'],
    ['dpm-set-device-owner.already-owner.txt', 'already_has_owner'],
    ['dpm-set-device-owner.unknown-admin.txt', 'unknown_admin'],
    // Synthetic: the documented MIUI / HyperOS answer when "USB debugging (Security settings)" is off.
    ['dpm-set-device-owner.miui-security.synthetic.txt', 'shell_restricted'],
  ])('%s is classified as %s', (file, reason) => {
    const output = fixture(file)
    expect(classifyDeviceOwnerFailure(output)).toBe(reason)
    expect(describeDeviceOwnerFailure(output).startsWith(`${reason}: `)).toBe(true)
  })

  test('the detail keeps the phone\'s own sentence and drops the stack trace', () => {
    const detail = describeDeviceOwnerFailure(fixture('dpm-set-device-owner.several-users.txt'))
    expect(detail).toContain('there are already several users on the device')
    expect(detail).not.toContain('DevicePolicyManagerService.java')
    expect(detail).not.toContain('Exception occurred while executing')
  })

  test('an unknown failure keeps its first meaningful line', () => {
    expect(describeDeviceOwnerFailure('\nError: something new\n\tat a.b.c(X.java:1)\n')).toBe('other: Error: something new')
    expect(classifyDeviceOwnerFailure('Error: something new')).toBe('other')
  })

  test('no output at all still gives a readable detail', () => {
    expect(describeDeviceOwnerFailure('')).toBe('other: dpm set-device-owner failed without output')
  })
})

describe('formatLogLine', () => {
  test('command and first line of output', () => {
    const result = { stdout: fixture('dpm-set-device-owner.success.txt'), stderr: '', exitCode: 0 }
    expect(formatLogLine('dpm set-device-owner x/.Y', result)).toBe(
      '$ dpm set-device-owner x/.Y -> Success: Device owner set to package org.abueloos.os/.AbueloDeviceAdminReceiver',
    )
  })

  test('a failure shows the exception line and the exit code', () => {
    const result = { stdout: '', stderr: fixture('dpm-set-device-owner.several-users.txt'), exitCode: 255 }
    expect(formatLogLine('dpm x', result)).toBe(
      '$ dpm x -> java.lang.IllegalStateException: Not allowed to set the device owner because there are already several users on the device. (exit 255)',
    )
  })

  test('a silent command', () => {
    expect(formatLogLine('settings put system a 1', { stdout: '', stderr: '', exitCode: 0 })).toBe('$ settings put system a 1 -> ok')
    expect(formatLogLine('settings put system a 1', { stdout: '', stderr: '', exitCode: 1 })).toBe('$ settings put system a 1 (exit 1)')
  })

  test('long output is cut', () => {
    const line = formatLogLine('x', { stdout: 'a'.repeat(1000), stderr: '', exitCode: 0 })
    expect(line.length).toBeLessThan(220)
  })
})
