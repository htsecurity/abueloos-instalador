import { AdbDaemonWebUsbDevice } from '@yume-chan/adb-daemon-webusb'
import { describe, expect, test } from 'vitest'
import { InstallerError } from '../../src/core'
import { connectWebUsb, isWebUsbSupported } from '../../src/transports'
import type { UsbPhone, WebUsbEnvironment } from '../../src/transports/webusb'
import { fakeUsbPhone, memoryCredentialStore } from '../support/fake-adbd'

const SHORT_TIMEOUT_MS = 150

function environment(requestDevice: () => Promise<UsbPhone | undefined>, preloadedKey = false): WebUsbEnvironment {
  const store = memoryCredentialStore(preloadedKey)
  return { chooser: { requestDevice }, createCredentialStore: () => store, authorizationTimeoutMs: SHORT_TIMEOUT_MS }
}

function domError(name: string, message: string): Error {
  const error = new Error(message)
  error.name = name
  return error
}

async function failure(promise: Promise<unknown>): Promise<InstallerError> {
  const error: unknown = await promise.then(
    () => new Error('expected a rejection'),
    (reason: unknown) => reason,
  )
  if (!(error instanceof InstallerError)) throw new Error(`not an InstallerError: ${String(error)}`)
  return error
}

describe('WebUSB transport (against a pretend phone, no real USB)', () => {
  test('Node has no WebUSB: unsupported', async () => {
    expect(isWebUsbSupported()).toBe(false)
    expect((await failure(connectWebUsb())).code).toBe('unsupported_browser')
  })

  test('closing the chooser is no_device_selected', async () => {
    const error = await failure(connectWebUsb(undefined, environment(() => Promise.resolve(undefined))))
    expect(error.code).toBe('no_device_selected')
  })

  test('a chooser that cannot open (no user gesture) is unknown, with the browser message as detail', async () => {
    const blocked = (): Promise<undefined> => Promise.reject(domError('SecurityError', 'Must be handling a user gesture'))
    const error = await failure(connectWebUsb(undefined, environment(blocked)))
    expect(error.code).toBe('unknown')
    expect(error.detail).toContain('user gesture')
  })

  test.each([
    ['the library says the interface is claimed', new AdbDaemonWebUsbDevice.DeviceBusyError()],
    ['the browser cannot claim the interface', domError('NetworkError', 'Unable to claim interface.')],
  ])('device_busy when %s', async (_name, cause) => {
    const phone: UsbPhone = { serial: 'X', connect: () => Promise.reject(cause), raw: { close: () => Promise.resolve() } }
    const error = await failure(connectWebUsb(undefined, environment(() => Promise.resolve(phone))))
    expect(error.code).toBe('device_busy')
  })

  test('the system refuses to open the phone (no driver, no permission): usb_access_denied, not "another program"', async () => {
    // Chromium rejects open() with exactly this for any failed open.
    const cause = domError('SecurityError', 'Access denied.')
    const phone: UsbPhone = { serial: 'X', connect: () => Promise.reject(cause), raw: { close: () => Promise.resolve() } }
    const error = await failure(connectWebUsb(undefined, environment(() => Promise.resolve(phone))))
    expect(error.code).toBe('usb_access_denied')
    expect(error.detail).toContain('Access denied.')
  })

  test('first time on this browser: announces the prompt, then connects when the person allows it', async () => {
    const fake = fakeUsbPhone('allow', 'ZY000TEST')
    let waiting = 0
    const session = await connectWebUsb(
      () => {
        waiting += 1
      },
      environment(() => Promise.resolve(fake.phone)),
    )
    expect(waiting).toBe(1)
    expect(session.serial).toBe('ZY000TEST')
    // CNXN, then the public key (type 3) because there was no stored key to sign with.
    expect(fake.received).toEqual(['4e584e43:16777217', '48545541:3'])
    await session.close()
  })

  test('known key that the phone no longer trusts: tries the signature first, then prompts', async () => {
    const fake = fakeUsbPhone('allow')
    let waiting = 0
    const session = await connectWebUsb(
      () => {
        waiting += 1
      },
      environment(() => Promise.resolve(fake.phone), true),
    )
    expect(fake.received).toEqual(['4e584e43:16777217', '48545541:2', '48545541:3'])
    expect(waiting).toBe(1)
    await session.close()
  })

  test('nobody answers the prompt: unauthorized after the timeout, and the USB device is released', async () => {
    const fake = fakeUsbPhone('ignore')
    let waiting = 0
    const started = Date.now()
    const error = await failure(
      connectWebUsb(
        () => {
          waiting += 1
        },
        environment(() => Promise.resolve(fake.phone)),
      ),
    )
    expect(error.code).toBe('unauthorized')
    expect(waiting).toBe(1)
    expect(Date.now() - started).toBeGreaterThanOrEqual(SHORT_TIMEOUT_MS - 10)
    expect(fake.closed()).toBe(true)
  })

  test('cable pulled during the handshake: connection_lost', async () => {
    const fake = fakeUsbPhone('unplug')
    const error = await failure(connectWebUsb(undefined, environment(() => Promise.resolve(fake.phone))))
    expect(error.code).toBe('connection_lost')
  })
})
