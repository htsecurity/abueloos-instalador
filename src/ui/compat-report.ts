import { OFFICIAL_APK } from '../core/official-build'
import { stepsForMode } from '../core/types'
import type { DeviceInfo, InstallReport, StepId, StepStatus } from '../core/types'
import type { Dictionary } from '../i18n/es'
import { LINKS } from './links'

export interface CompatReport {
  readonly title: string
  readonly body: string
  /** What the "copy" button puts on the clipboard: the title, a blank line and the body. */
  readonly clipboardText: string
  /**
   * Where the person pastes it: the repository's issue chooser. Not a prefilled `issues/new?title=&body=` link:
   * the repository disables blank issues, so GitHub drops that text for everyone without write access.
   */
  readonly url: string
}

interface CompatReportInput {
  readonly device: DeviceInfo
  readonly report: InstallReport
  /** Final status per step as the wizard saw it. */
  readonly steps: Readonly<Record<StepId, StepStatus>>
  readonly t: Dictionary
}

/**
 * Builds the "it worked on my phone" report for the public compatibility list.
 * It carries the model, the Android version and the result of each step. Never the serial number.
 */
export function buildCompatReport({ device, report, steps, t }: CompatReportInput): CompatReport {
  const copy = t.report
  const yesNo = (value: boolean): string => (value ? copy.yes : copy.no)
  const title = copy.title(device.manufacturer, device.model, device.androidRelease)
  const lines = [
    `${copy.manufacturer}: ${device.manufacturer}`,
    `${copy.model}: ${device.model}`,
    `AbueloOS ${OFFICIAL_APK.versionName} (APK ${OFFICIAL_APK.versionCode})`,
    `${copy.android}: ${device.androidRelease} (${copy.apiLevel} ${device.sdk})`,
    `${copy.ownerConfirmed}: ${yesNo(report.deviceOwnerConfirmed)}`,
    `${copy.homeConfirmed}: ${yesNo(report.homeRoleConfirmed)}`,
    '',
    `${copy.stepsHeading}:`,
    ...stepsForMode(report.mode ?? 'provision').map((stepId) => `- ${t.install.steps[stepId]}: ${t.install.stepStatus[steps[stepId]]}`),
    '',
    copy.afterRestart,
    '',
    copy.footer,
  ]
  const body = lines.join('\n')
  return { title, body, clipboardText: `${title}\n\n${body}`, url: LINKS.newIssueChooser }
}
