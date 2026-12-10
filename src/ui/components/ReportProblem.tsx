import { useI18n } from '../../i18n/context'
import { LINKS } from '../links'
import { ExternalLink } from './ExternalLink'
import { TechnicalDetails } from './TechnicalDetails'

interface ReportProblemProps {
  readonly logLines: readonly string[]
}

/** Shown under every failure: the technical log, and where to report it without leaking personal data. */
export function ReportProblem({ logLines }: ReportProblemProps) {
  const { t } = useI18n()
  return (
    <div className="space-y-5">
      <TechnicalDetails logLines={logLines} />
      <div className="space-y-1">
        <ExternalLink href={LINKS.newIssueChooser}>{t.install.reportIssue}</ExternalLink>
        <p className="max-w-[60ch] text-base text-ink-soft">{t.install.reportReminder}</p>
      </div>
    </div>
  )
}
