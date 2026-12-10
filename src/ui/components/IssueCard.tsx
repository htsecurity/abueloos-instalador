import type { PreflightIssue } from '../../core/types'
import { useI18n } from '../../i18n/context'
import { Callout } from './Callout'
import type { CalloutTone } from './Callout'

interface IssueCardProps {
  readonly issue: PreflightIssue
}

const TONE: Readonly<Record<PreflightIssue['severity'], CalloutTone>> = {
  block: 'danger',
  warn: 'warn',
  info: 'ok',
}

/** One preflight finding: what the phone has, and how to fix it when it blocks the install. */
export function IssueCard({ issue }: IssueCardProps) {
  const { t } = useI18n()
  const copy = t.check.preflight[issue.code]
  return (
    <Callout tone={TONE[issue.severity]} label={t.check.severity[issue.severity]} title={copy.title(issue.value)} level={3}>
      <p>{copy.fix(issue.value)}</p>
    </Callout>
  )
}
