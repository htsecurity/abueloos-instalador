import { MAIN_USER_ID, packagePathCommand, READ_COMMANDS } from './commands'
import { ABUELOOS_PACKAGE } from './manifest'
import { isRoleHolder, mergeUsers, parseAccountCount, parseBatteryPercent, parseDeviceOwner, parseUsers, USER_COUNT_UNKNOWN } from './parsers'
import type { AndroidUser, DeviceInfo, DeviceSession, ShellResult } from './types'

const SDK_UNKNOWN = 0

async function readLine(session: DeviceSession, command: string): Promise<string> {
  const { stdout } = await session.shell(command)
  return stdout.trim()
}

function parseSdk(raw: string): number {
  const sdk = Number.parseInt(raw, 10)
  // An unreadable API level counts as too old (fail closed).
  return Number.isFinite(sdk) ? sdk : SDK_UNKNOWN
}

/**
 * Every user on the phone. `pm list users` alone is not enough: on at least one Realme it listed a single user while
 * `dpm` refused for "several users" (issue #10), so `dumpsys user` is read too and both lists are merged.
 * Empty when neither answer could be understood.
 */
export async function listUsers(session: DeviceSession): Promise<AndroidUser[]> {
  const listed = await session.shell(READ_COMMANDS.users)
  const details = await session.shell(READ_COMMANDS.userDetails)
  return mergeUsers(parseUsers(listed.stdout), parseUsers(details.stdout))
}

/**
 * Reads everything the wizard needs to know about the phone. Read-only: changes nothing on the device.
 * `accountCount` and `userCount` are -1 when the phone's answer could not be parsed (preflight then blocks).
 */
export async function inspectDevice(session: DeviceSession, packageName: string = ABUELOOS_PACKAGE): Promise<DeviceInfo> {
  const packagePath = packagePathCommand(packageName)
  const manufacturer = await readLine(session, READ_COMMANDS.manufacturer)
  const model = await readLine(session, READ_COMMANDS.model)
  const androidRelease = await readLine(session, READ_COMMANDS.androidRelease)
  const sdk = parseSdk(await readLine(session, READ_COMMANDS.sdk))
  const accounts = await session.shell(READ_COMMANDS.accounts)
  const devicePolicy = await session.shell(READ_COMMANDS.devicePolicy)
  const users = await listUsers(session)
  const battery = await session.shell(READ_COMMANDS.battery)
  let installed = await session.shell(packagePath)
  // Older package managers return an empty result for --user current even after a successful install.
  // Read the active user explicitly. Never guess user 0 when a secondary profile is active.
  if (sdk <= 30 && !/^package:/m.test(installed.stdout)) {
    const current = await session.shell(READ_COMMANDS.currentUser)
    const id = current.stdout.trim()
    if (current.exitCode === 0 && /^\d{1,9}$/.test(id)) {
      installed = await session.shell(packagePathCommand(packageName, Number(id)))
    }
  }

  return {
    serial: session.serial,
    manufacturer,
    model,
    androidRelease,
    sdk,
    accountCount: parseAccountCount(accounts.stdout),
    deviceOwnerPackage: parseDeviceOwner(devicePolicy.stdout),
    userCount: users.length === 0 ? USER_COUNT_UNKNOWN : users.length,
    extraUsers: users.filter((user) => user.id !== MAIN_USER_ID),
    batteryPercent: parseBatteryPercent(battery.stdout),
    abueloosInstalled: /^package:/m.test(installed.stdout),
  }
}

/** Android 10 can resolve the HOME intent even when cmd role cannot list its holders. */
export async function confirmsHome(session: DeviceSession, holders: ShellResult, pkg: string): Promise<boolean> {
  if (isRoleHolder(holders.stdout, pkg)) return true
  if (holders.exitCode === 0 && !/unknown command|not found|can't find service/i.test(holders.stdout + holders.stderr)) {
    return false
  }
  const resolved = await session.shell(READ_COMMANDS.resolveHome)
  const component = resolved.stdout.trim().split(/\r?\n/).at(-1)
  return resolved.exitCode === 0 && component?.split('/')[0] === pkg && component.includes('/')
}
