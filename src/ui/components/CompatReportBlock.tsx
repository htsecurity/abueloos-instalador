import type { InstallReport } from '../../core/types'
import { useI18n } from '../../i18n/context'
import { buildCompatReport } from '../compat-report'
import type { WizardState } from '../state'
import { CopyButton } from './CopyButton'
import { Disclosure } from './Disclosure'
import { ExternalLink } from './ExternalLink'

interface CompatReportBlockProps {
  readonly state: WizardState
  readonly report: InstallReport
  readonly isDemo: boolean
}

/** "Did it work on your phone?": a report the person can read, copy and paste into a GitHub issue. */
export function CompatReportBlock({ state, report, isDemo }: CompatReportBlockProps) {
  const { t } = useI18n()
  const copy = t.done
  const compat = buildCompatReport({ device: report.device, report, steps: state.steps, t })

  return (
    <section aria-labelledby="compat-title" className="space-y-4 rounded-2xl border-2 border-ink bg-white p-5 sm:p-7">
      <h2 id="compat-title" className="text-2xl font-bold">
        {copy.compatTitle}
      </h2>
      <p className="max-w-[60ch]">{copy.compatBody}</p>
      {isDemo ? (
        <p className="font-semibold">{copy.compatDemo}</p>
      ) : (
        <div className="space-y-3">
          <CopyButton
            getText={() => compat.clipboardText}
            label={copy.compatCopy}
            copiedLabel={copy.compatCopied}
            failedLabel={t.install.copyFailed}
          />
          <ExternalLink href={compat.url} appearance="button">
            {copy.compatButton}
          </ExternalLink>
          <p className="text-base text-ink-soft">{copy.compatAccountNote}</p>
        </div>
      )}
      <Disclosure summary={copy.compatPreview}>
        <p className="font-bold">{compat.title}</p>
        <pre className="overflow-x-auto rounded-lg bg-paper px-4 py-3 font-mono text-sm leading-relaxed whitespace-pre-wrap">
          {compat.body}
        </pre>
      </Disclosure>
    </section>
  )
}
