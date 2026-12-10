import type { Adb } from '@yume-chan/adb'
import { describe, expect, test } from 'vitest'
import { InstallerError } from '../../src/core'
import { asInstallerError, withTimeout } from '../../src/transports/errors'
import { AdbDeviceSession, splitExitTrailer, withExitTrailer } from '../../src/transports/session'
import type { AdbSessionOptions } from '../../src/transports/session'

const never = <T>(): Promise<T> => new Promise<T>(() => undefined)

interface FakeAdb {
  readonly adb: Adb
  /** Ends the connection like the library does: cleanly, or with the error that killed the dispatcher. */
  readonly disconnect: (error?: Error) => void
}

/** Just the parts of Adb the session touches. Every command it is given hangs, like a phone that stopped answering. */
function hangingAdb(): FakeAdb {
  let disconnect: (error?: Error) => void = () => undefined
  const disconnected = new Promise<void>((resolve, reject) => {
    disconnect = (error) => (error ? reject(error) : resolve())
  })
  const fake = {
    serial: 'FAKE',
    disconnected,
    subprocess: { shellProtocol: { isSupported: true, spawnWaitText: () => never() } },
    close: () => Promise.resolve(),
  }
  return { adb: fake as unknown as Adb, disconnect }
}

async function failure(promise: Promise<unknown>): Promise<InstallerError> {
  const error: unknown = await promise.then(
    () => new Error('expected a rejection'),
    (reason: unknown) => reason,
  )
  if (!(error instanceof InstallerError)) throw new Error(`not an InstallerError: ${String(error)}`)
  return error
}

describe('AdbDeviceSession: a phone that stops answering', () => {
  const SHORT_MS = 60
  const LONG_MS = 30_000
  const APK = new Uint8Array(8)
  const session = (fake: FakeAdb, options: AdbSessionOptions): AdbDeviceSession => new AdbDeviceSession(fake.adb, 'FAKE', options)

  test('an install the phone never finishes (a question on its screen) fails as apk_install_failed after the timeout', async () => {
    const fake = hangingAdb()
    const started = Date.now()
    const error = await failure(session(fake, { installTimeoutMs: SHORT_MS, installStream: () => never() }).installApk(APK))
    expect(error.code).toBe('apk_install_failed')
    expect(error.detail).toBe('the phone did not finish the install in time; it may be showing a question')
    expect(Date.now() - started).toBeGreaterThanOrEqual(SHORT_MS - 10)
  })

  test('a refusal from the package manager keeps its own text as the detail', async () => {
    const refuse = (): Promise<void> => Promise.reject(new Error('Failure [INSTALL_FAILED_INSUFFICIENT_STORAGE]'))
    const error = await failure(session(hangingAdb(), { installTimeoutMs: LONG_MS, installStream: refuse }).installApk(APK))
    expect(error).toMatchObject({ code: 'apk_install_failed', detail: 'Failure [INSTALL_FAILED_INSUFFICIENT_STORAGE]' })
  })

  test('a command pending when the connection dies fails at once with connection_lost, not after the long timeout', async () => {
    const fake = hangingAdb()
    const pending = failure(session(fake, { shellTimeoutMs: LONG_MS }).shell('getprop ro.product.manufacturer'))
    const started = Date.now()
    // What the library does when adbd sends a packet the dispatcher cannot handle (the stale-handshake case).
    fake.disconnect(new Error('Unknown command: 48545541'))
    expect((await pending).code).toBe('connection_lost')
    expect(Date.now() - started).toBeLessThan(1000)
  })

  test('an install pending when the cable is pulled fails at once with connection_lost', async () => {
    const fake = hangingAdb()
    const pending = failure(session(fake, { installTimeoutMs: LONG_MS, installStream: () => never() }).installApk(APK))
    fake.disconnect()
    expect((await pending).code).toBe('connection_lost')
  })

  test('a connection that ends with an error leaves no unhandled rejection behind, and close() still works', async () => {
    const fake = hangingAdb()
    const open = session(fake, {})
    fake.disconnect(new Error('Unknown command: 48545541'))
    await new Promise((resolve) => setTimeout(resolve, 10))
    await expect(open.shell('getprop x')).rejects.toMatchObject({ code: 'connection_lost' })
    await expect(open.close()).resolves.toBeUndefined()
  })
})

describe('exit code on phones without the shell protocol', () => {
  test('asks the shell to print the exit code after the command', () => {
    expect(withExitTrailer('pm list users')).toBe('pm list users; echo __abueloos_exit__:$?')
  })

  test('splits output and exit code', () => {
    expect(splitExitTrailer('Users:\n\tUserInfo{0:Owner:c13} running\n__abueloos_exit__:0\n')).toEqual({
      stdout: 'Users:\n\tUserInfo{0:Owner:c13} running\n',
      stderr: '',
      exitCode: 0,
    })
    expect(splitExitTrailer('Error: nope\r\n__abueloos_exit__:255\r\n')?.exitCode).toBe(255)
  })

  test('a command with no output', () => {
    expect(splitExitTrailer('__abueloos_exit__:1\n')).toEqual({ stdout: '', stderr: '', exitCode: 1 })
  })

  test('output cut short has no exit code', () => {
    expect(splitExitTrailer('Users:\n\tUserInfo{0:Ow')).toBeNull()
  })
})

describe('withTimeout', () => {
  const timedOut = (): InstallerError => new InstallerError('unauthorized', 'too slow')

  test('passes a result that arrives in time', async () => {
    await expect(withTimeout(Promise.resolve(7), 1000, timedOut)).resolves.toBe(7)
  })

  test('rejects with the given error when time runs out, and ignores the late result', async () => {
    const never = new Promise<number>(() => undefined)
    await expect(withTimeout(never, 20, timedOut)).rejects.toMatchObject({ code: 'unauthorized' })
  })

  test('passes a failure through', async () => {
    await expect(withTimeout(Promise.reject(new Error('boom')), 1000, timedOut)).rejects.toThrow('boom')
  })
})

describe('asInstallerError', () => {
  test('keeps an InstallerError and wraps anything else', () => {
    const original = new InstallerError('device_busy', 'x')
    expect(asInstallerError(original, 'unknown')).toBe(original)
    expect(asInstallerError(new Error('boom'), 'connection_lost')).toMatchObject({ code: 'connection_lost', detail: 'boom' })
    expect(asInstallerError('text', 'unknown').detail).toBe('text')
  })
})
