import { MAIN_USER_ID, packagePathCommand, READ_COMMANDS } from './commands'
import { ABUELOOS_PACKAGE } from './manifest'
import { mergeUsers, parseAccountCount, parseBatteryPercent, parseDeviceOwner, parseUsers, USER_COUNT_UNKNOWN } from './parsers'
import type { AndroidUser, DeviceInfo, DeviceSession } from './types'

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
  const installed = await session.shell(packagePath)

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
