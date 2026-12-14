import { InstallerError } from '../../src/core/types'
import type { DeviceSession, ShellResult } from '../../src/core/types'
import { fixture } from './fixtures'

export type Reply = Partial<ShellResult> | ((command: string, callNumber: number) => Partial<ShellResult>)

export interface FakePhoneOptions {
  /** Answers by exact command. A command that is not listed succeeds with empty output. */
  readonly replies?: Readonly<Record<string, Reply>>
  /** Rejects installApk with this error. */
  readonly installError?: Error
  /** shell() rejects with connection_lost from this command on (matched by substring). */
  readonly disconnectAt?: string
}

export interface FakePhone {
  readonly session: DeviceSession
  readonly commands: string[]
  readonly installedApks: Uint8Array[]
}

const PACKAGE = 'org.abueloos.os'
const ADMIN = `${PACKAGE}/.AbueloDeviceAdminReceiver`
const HOME_HOLDERS = 'cmd role get-role-holders --user 0 android.app.role.HOME'

const ok = (stdout = ''): Partial<ShellResult> => ({ stdout })

/** A wiped Android 14 phone, answering with the real captures. It becomes provisioned as commands arrive. */
export function freshPhoneReplies(): Record<string, Reply> {
  let owner = false
  let home = false
  let installed = false
  return {
    'getprop ro.product.manufacturer': ok('Google\n'),
    'getprop ro.product.model': ok('sdk_gphone64_arm64\n'),
    'getprop ro.build.version.release': ok('14\n'),
    'getprop ro.build.version.sdk': ok('34\n'),
    'dumpsys account': ok(fixture('dumpsys-account.fresh.txt')),
    'pm list users': ok(fixture('pm-list-users.fresh.txt')),
    'dumpsys battery': ok(fixture('dumpsys-battery.txt')),
    'dumpsys device_policy': () =>
      ok(fixture(owner ? 'dumpsys-device-policy.provisioned.txt' : 'dumpsys-device-policy.fresh.txt')),
    [`pm path --user current ${PACKAGE}`]: () => (installed ? ok('package:/data/app/base.apk\n') : { exitCode: 1 }),
    [`dpm set-device-owner ${ADMIN}`]: () => {
      owner = true
      return ok(fixture('dpm-set-device-owner.success.txt'))
    },
    [`cmd role add-role-holder --user 0 android.app.role.HOME ${PACKAGE} 0`]: () => {
      home = true
      return ok()
    },
    [HOME_HOLDERS]: () => ok(fixture(home ? 'role-home.provisioned.txt' : 'role-home.fresh.txt')),
    __installed__: () => {
      installed = true
      return ok()
    },
  }
}

export function fakePhone(options: FakePhoneOptions = {}): FakePhone {
  const replies: Record<string, Reply> = { ...freshPhoneReplies(), ...options.replies }
  const commands: string[] = []
  const installedApks: Uint8Array[] = []
  const calls = new Map<string, number>()

  const answer = (command: string): ShellResult => {
    const callNumber = (calls.get(command) ?? 0) + 1
    calls.set(command, callNumber)
    const reply = replies[command]
    const partial = typeof reply === 'function' ? reply(command, callNumber) : (reply ?? {})
    return { stdout: '', stderr: '', exitCode: 0, ...partial }
  }

  const session: DeviceSession = {
    serial: 'FAKE123',
    shell: (command) => {
      if (options.disconnectAt !== undefined && command.includes(options.disconnectAt)) {
        return Promise.reject(new InstallerError('connection_lost', 'cable unplugged'))
      }
      commands.push(command)
      return Promise.resolve(answer(command))
    },
    installApk: (apk, onProgress) => {
      if (options.installError) return Promise.reject(options.installError)
      installedApks.push(apk)
      onProgress?.(apk.byteLength / 2, apk.byteLength)
      onProgress?.(apk.byteLength, apk.byteLength)
      answer('__installed__')
      return Promise.resolve()
    },
    close: () => Promise.resolve(),
  }
  return { session, commands, installedApks }
}
