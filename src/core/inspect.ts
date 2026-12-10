import { packagePathCommand, READ_COMMANDS } from './commands'
import { ABUELOOS_PACKAGE } from './manifest'
import { parseAccountCount, parseBatteryPercent, parseDeviceOwner, parseUserCount } from './parsers'
import type { DeviceInfo, DeviceSession } from './types'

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
  const users = await session.shell(READ_COMMANDS.users)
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
    userCount: parseUserCount(users.stdout),
    batteryPercent: parseBatteryPercent(battery.stdout),
    abueloosInstalled: /^package:/m.test(installed.stdout),
  }
}
