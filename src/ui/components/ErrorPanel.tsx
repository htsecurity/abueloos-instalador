import type { ReactNode } from 'react'
import type { DeviceOwnerFailureReason, InstallerErrorCode } from '../../core/types'
import { useI18n } from '../../i18n/context'
import { errorCopyFor } from '../error-copy'
import { Callout } from './Callout'
import { Disclosure } from './Disclosure'

interface ErrorPanelProps {
  readonly code: InstallerErrorCode
  /** Why the device owner step failed, when known: each cause has its own explanation and its own fix. */
  readonly reason?: DeviceOwnerFailureReason
  /** Extra sentence under the body, e.g. which install step stopped. */
  readonly note?: string
  /** Set when the screen heading already says what happened. */
  readonly hideTitle?: boolean
  /** Heading for the list of things to try. */
  readonly tryThisLabel: string
  readonly children?: ReactNode
}

const ADB_KILL_SERVER = 'adb kill-server'

/** One failure, explained by its error code (and reason): what happened, then what to try. Never the raw detail. */
export function ErrorPanel({ code, reason, note, hideTitle = false, tryThisLabel, children }: ErrorPanelProps) {
  const { t } = useI18n()
  const copy = errorCopyFor(t, { code, reason })
  return (
    <div className="space-y-5">
      <Callout tone="danger" title={hideTitle ? undefined : copy.title} role="alert">
        <p>{copy.body}</p>
        {note !== undefined && <p className="font-semibold">{note}</p>}
      </Callout>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">{tryThisLabel}</h2>
        <ol className="list-decimal space-y-2 pl-6 marker:font-bold">
          {copy.tips.map((tip) => (
            <li key={tip} className="pl-1">
              {tip}
            </li>
          ))}
        </ol>
      </section>

      {code === 'device_busy' && (
        <Disclosure summary={t.connect.terminalSummary}>
          <p>{t.connect.terminalBody}</p>
          <pre className="overflow-x-auto rounded-lg bg-ink-deep px-4 py-3 font-mono text-base text-white">
            <code>{ADB_KILL_SERVER}</code>
          </pre>
        </Disclosure>
      )}

      {children}
    </div>
  )
}
