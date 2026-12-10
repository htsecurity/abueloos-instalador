import { useI18n } from '../../i18n/context'
import { CopyButton } from './CopyButton'
import { Disclosure } from './Disclosure'

interface TechnicalDetailsProps {
  readonly logLines: readonly string[]
}

/** The raw log, collapsed by default. This is the only place technical output is ever shown. */
export function TechnicalDetails({ logLines }: TechnicalDetailsProps) {
  const { t } = useI18n()
  const copy = t.install
  const text = logLines.join('\n')
  return (
    <Disclosure summary={copy.detailsSummary}>
      <pre
        tabIndex={0}
        aria-label={copy.detailsSummary}
        className="max-h-72 overflow-auto rounded-lg bg-ink-deep px-4 py-3 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap text-white"
      >
        {logLines.length === 0 ? copy.detailsEmpty : text}
      </pre>
      <CopyButton getText={() => text} label={copy.copy} copiedLabel={copy.copied} failedLabel={copy.copyFailed} />
    </Disclosure>
  )
}
