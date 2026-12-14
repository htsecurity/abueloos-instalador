import type { Adb } from '@yume-chan/adb'
import { PackageManager } from '@yume-chan/android-bin'
import { ReadableStream } from '@yume-chan/stream-extra'
import { InstallerError } from '../core/types'
import type { DeviceSession, ShellResult } from '../core/types'
import { errorMessage, withTimeout } from './errors'

/** No command of the installer takes anywhere near this long; a stuck one means the phone is gone. */
const SHELL_TIMEOUT_MS = 120_000
/**
 * Copying the APK takes seconds. The rest of this allowance is for a question the phone may put on its screen
 * during the install (seen in documentation for Play Protect and some makers); without a limit the page would
 * wait for ever on a step it tells the person not to interrupt.
 */
const INSTALL_TIMEOUT_MS = 180_000
const INSTALL_CHUNK_BYTES = 64 * 1024
/** Trailer used to recover the exit code on phones without the shell protocol (Android 6 and older). */
const EXIT_MARKER = '__abueloos_exit__:'
const EXIT_TRAILER = new RegExp(`${EXIT_MARKER}(\\d+)\\s*$`)

/** Appends the trailer that makes the phone's shell print the exit code of `command`. */
export function withExitTrailer(command: string): string {
  return `${command}; echo ${EXIT_MARKER}$?`
}

/** Splits the output of a `withExitTrailer` command. Null when the trailer is missing (the command was cut short). */
export function splitExitTrailer(output: string): ShellResult | null {
  const trailer = EXIT_TRAILER.exec(output)
  if (!trailer) return null
  return { stdout: output.slice(0, trailer.index), stderr: '', exitCode: Number(trailer[1]) }
}

type InstallStream = (adb: Adb, totalBytes: number, stream: ReadableStream<Uint8Array>) => Promise<void>

/** Only for tests; the defaults are the real thing. */
export interface AdbSessionOptions {
  readonly shellTimeoutMs?: number
  readonly installTimeoutMs?: number
  readonly installStream?: InstallStream
}

// The library omits numeric zero when serializing options. "current" keeps --user explicit.
const packageManagerInstall: InstallStream = (adb, totalBytes, stream) =>
  new PackageManager(adb).installStream(totalBytes, stream, { user: 'current', skipExisting: false })

/** One phone behind an Adb instance, whatever the transport (WebUSB, WebSocket bridge, TCP). */
export class AdbDeviceSession implements DeviceSession {
  readonly serial: string
  readonly #adb: Adb
  readonly #shellTimeoutMs: number
  readonly #installTimeoutMs: number
  readonly #installStream: InstallStream
  #disconnected = false

  constructor(adb: Adb, serial: string = adb.serial, options: AdbSessionOptions = {}) {
    this.#adb = adb
    this.serial = serial
    this.#shellTimeoutMs = options.shellTimeoutMs ?? SHELL_TIMEOUT_MS
    this.#installTimeoutMs = options.installTimeoutMs ?? INSTALL_TIMEOUT_MS
    this.#installStream = options.installStream ?? packageManagerInstall
    adb.disconnected.then(
      () => {
        this.#disconnected = true
      },
      () => {
        this.#disconnected = true
      },
    )
  }

  async shell(command: string): Promise<ShellResult> {
    if (this.#disconnected) throw new InstallerError('connection_lost', 'the phone is no longer connected')
    try {
      return await withTimeout(
        this.#untilDisconnected(this.#spawn(command)),
        this.#shellTimeoutMs,
        () => new InstallerError('connection_lost', `no answer from the phone: ${command}`),
      )
    } catch (error) {
      if (error instanceof InstallerError) throw error
      throw new InstallerError('connection_lost', `${command}: ${errorMessage(error)}`)
    }
  }

  /**
   * Rejects with connection_lost as soon as the connection ends. The library does not settle a request that is
   * still pending when its dispatcher dies, so without this a dead connection is only noticed at the timeout.
   */
  #untilDisconnected<T>(work: Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const lost = (): void => reject(new InstallerError('connection_lost', 'the phone disconnected'))
      this.#adb.disconnected.then(lost, lost)
      work.then(resolve, reject)
    })
  }

  /** The command goes as ONE argument so the library does not split and re-join it. */
  async #spawn(command: string): Promise<ShellResult> {
    const shellProtocol = this.#adb.subprocess.shellProtocol
    if (shellProtocol?.isSupported) {
      return shellProtocol.spawnWaitText([command])
    }
    // Old adbd mixes stdout and stderr and reports no exit code: ask the shell to print it.
    const output = await this.#adb.subprocess.noneProtocol.spawnWaitText([withExitTrailer(command)])
    const result = splitExitTrailer(output)
    if (!result) throw new Error('the command ended without an exit code')
    return result
  }

  /** `adb install -r`, streamed straight to the package manager (falls back to push + install on old phones). */
  async installApk(apk: Uint8Array, onProgress?: (sentBytes: number, totalBytes: number) => void): Promise<void> {
    const totalBytes = apk.byteLength
    let sentBytes = 0
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sentBytes >= totalBytes) {
          controller.close()
          return
        }
        const end = Math.min(sentBytes + INSTALL_CHUNK_BYTES, totalBytes)
        controller.enqueue(apk.subarray(sentBytes, end))
        sentBytes = end
        onProgress?.(sentBytes, totalBytes)
      },
    })

    if (this.#disconnected) throw new InstallerError('connection_lost', 'the phone is no longer connected')
    try {
      await withTimeout(
        this.#untilDisconnected(this.#installStream(this.#adb, totalBytes, stream)),
        this.#installTimeoutMs,
        () => new InstallerError('apk_install_failed', 'the phone did not finish the install in time; it may be showing a question'),
      )
    } catch (error) {
      if (error instanceof InstallerError) throw error
      const code = this.#disconnected ? 'connection_lost' : 'apk_install_failed'
      throw new InstallerError(code, errorMessage(error))
    }
  }

  async close(): Promise<void> {
    this.#disconnected = true
    await this.#adb.close()
  }
}
