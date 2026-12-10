import type { DeviceSession } from '../../src/core/types'

export interface RecordingSession {
  readonly session: DeviceSession
  /** Every shell command sent through the session, in order. */
  readonly commands: readonly string[]
  /** How many times installApk was called. */
  readonly installs: () => number
}

/** Wraps a session and remembers what was asked of it, without changing any answer. */
export function recordSession(inner: DeviceSession): RecordingSession {
  const commands: string[] = []
  let installs = 0
  const session: DeviceSession = {
    serial: inner.serial,
    shell: (command) => {
      commands.push(command)
      return inner.shell(command)
    },
    installApk: (apk, onProgress) => {
      installs += 1
      return inner.installApk(apk, onProgress)
    },
    close: () => inner.close(),
  }
  return { session, commands, installs: () => installs }
}
