import type { PreflightIssue } from '../../core/types'
import { useI18n } from '../../i18n/context'
import { Callout } from './Callout'
import type { CalloutTone } from './Callout'

interface IssueCardProps {
  readonly issue: PreflightIssue
  readonly protectionOnly?: boolean
}

const TONE: Readonly<Record<PreflightIssue['severity'], CalloutTone>> = {
  block: 'danger',
  warn: 'warn',
  info: 'ok',
}

/** One preflight finding: what the phone has, and how to fix it when it blocks the install. */
export function IssueCard({ issue, protectionOnly = false }: IssueCardProps) {
  const { t } = useI18n()
  const copy = t.check.preflight[issue.code]
  return (
    <Callout
      tone={protectionOnly ? 'warn' : TONE[issue.severity]}
      label={protectionOnly ? t.modes.protectionOnly : t.check.severity[issue.severity]}
      title={copy.title(issue.value)}
      level={3}
    >
      <p>{copy.fix(issue.value)}</p>
    </Callout>
  )
}
