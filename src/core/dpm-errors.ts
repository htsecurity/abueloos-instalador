import { firstMeaningfulLine } from './text'
import type { DeviceOwnerFailureReason } from './types'

/**
 * Classifies the output of a failed `dpm set-device-owner` and turns it into one clear technical line.
 * The reason travels to the UI as `InstallerError.reason` (that is what picks the explanation shown);
 * the line, which also starts with the reason, only goes to the technical log.
 */
export type { DeviceOwnerFailureReason } from './types'

interface KnownFailure {
  readonly reason: DeviceOwnerFailureReason
  readonly pattern: RegExp
  readonly explanation: string
}

const KNOWN_FAILURES: readonly KnownFailure[] = [
  {
    reason: 'has_accounts',
    pattern: /already some accounts on the device/i,
    explanation: 'the phone still has accounts (Google or others); remove every account in Settings and try again',
  },
  {
    reason: 'extra_users',
    pattern: /already several users on the device/i,
    explanation: 'the phone has more than one user (guest, second user or work profile); remove them and try again',
  },
  {
    reason: 'already_has_owner',
    pattern: /device owner.*is already set|already has a device owner/i,
    explanation: 'the phone already has a device owner; only a factory reset removes it',
  },
  {
    reason: 'unknown_admin',
    pattern: /Unknown admin/i,
    explanation: 'the installed app does not contain the expected admin receiver',
  },
  {
    // Documented for MIUI and HyperOS (OwnDroid README); not seen on a phone by this project.
    reason: 'shell_restricted',
    pattern: /MANAGE_DEVICE_ADMINS/,
    explanation:
      'the phone\'s maker does not let USB debugging do this; on Xiaomi, Redmi and POCO turn on "USB debugging (Security settings)" in Developer options',
  },
]

export function classifyDeviceOwnerFailure(output: string): DeviceOwnerFailureReason {
  return KNOWN_FAILURES.find((failure) => failure.pattern.test(output))?.reason ?? 'other'
}

export function describeDeviceOwnerFailure(output: string): string {
  const raw = firstMeaningfulLine(output) || 'dpm set-device-owner failed without output'
  const known = KNOWN_FAILURES.find((failure) => failure.pattern.test(output))
  return known ? `${known.reason}: ${known.explanation} [${raw}]` : `other: ${raw}`
}
