import type { ApkManifest, DeviceInfo, InstallMode, PreflightIssue } from './types'

export const MIN_SDK = 28
export const LOW_BATTERY_PERCENT = 20
/** `value` of an issue whose number could not be read from the phone. */
export const UNKNOWN_VALUE = 'unknown'

function countValue(count: number): string {
  return count < 0 ? UNKNOWN_VALUE : count.toString()
}

/**
 * Decides whether the phone can become an AbueloOS phone. Pure: works on what inspectDevice read.
 * Fails closed: a count that could not be parsed (negative) blocks like a bad count would.
 */
export function preflight(info: DeviceInfo, manifest: Pick<ApkManifest, 'package'>): PreflightIssue[] {
  const issues: PreflightIssue[] = []
  const alreadyProvisioned = info.deviceOwnerPackage === manifest.package

  if (info.sdk < MIN_SDK) {
    issues.push({ code: 'android_too_old', severity: 'block', value: info.sdk > 0 ? info.sdk.toString() : UNKNOWN_VALUE })
  }

  if (alreadyProvisioned) {
    // Device owner is already ours: accounts and users no longer matter (the script skips set-device-owner too).
    issues.push({ code: 'already_provisioned', severity: 'info', value: manifest.package })
  } else {
    if (info.deviceOwnerPackage !== null) {
      issues.push({ code: 'other_device_owner', severity: 'block', value: info.deviceOwnerPackage })
    }
    if (info.accountCount !== 0) {
      issues.push({ code: 'has_accounts', severity: 'block', value: countValue(info.accountCount) })
    }
    if (info.userCount !== 1) {
      issues.push({ code: 'extra_users', severity: 'block', value: countValue(info.userCount) })
    }
  }

  if (info.batteryPercent !== null && info.batteryPercent < LOW_BATTERY_PERCENT) {
    issues.push({ code: 'low_battery', severity: 'warn', value: info.batteryPercent.toString() })
  }

  return issues
}

export function blockingIssues(issues: readonly PreflightIssue[]): PreflightIssue[] {
  return issues.filter((issue) => issue.severity === 'block')
}

/** Accounts and extra users only restrict provisioning. Never ignore an unrelated device owner. */
export function issuesForMode(issues: readonly PreflightIssue[], mode: InstallMode): readonly PreflightIssue[] {
  return mode === 'preserve'
    ? issues.filter(({ code }) => code !== 'has_accounts' && code !== 'extra_users')
    : issues
}
