import type { ReactNode } from 'react'
import { useI18n } from '../../i18n/context'
import type { Dictionary } from '../../i18n/es'
import { Button } from '../components/Button'
import { CopyButton } from '../components/CopyButton'
import { Disclosure } from '../components/Disclosure'
import { ErrorPanel } from '../components/ErrorPanel'
import { Icon, Spinner } from '../components/Icon'
import { PhonePrompt } from '../components/PhonePrompt'
import { ProgressBar } from '../components/ProgressBar'
import { ReportProblem } from '../components/ReportProblem'
import { ScreenHeading } from '../components/ScreenHeading'
import type { WizardState } from '../state'

interface ConnectScreenProps {
  readonly state: WizardState
  readonly browserSupported: boolean
  readonly onConnect: () => void
  readonly onBack: () => void
}

interface BackButtonProps {
  readonly label: string
  readonly onBack: () => void
}

function BackButton({ label, onBack }: BackButtonProps) {
  return (
    <Button variant="quiet" onClick={onBack}>
      <Icon name="back" className="size-5" />
      {label}
    </Button>
  )
}

/** What a screen reader hears while the connection moves on; empty when the screen itself says it (errors alert). */
function statusText(phase: WizardState['connectPhase'], copy: Dictionary['connect']): string {
  if (phase === 'choosing') return copy.choosingTitle
  if (phase === 'waiting_authorization') return copy.waitingTitle
  if (phase === 'reading') return copy.readingTitle
  return ''
}

export function ConnectScreen({ state, browserSupported, onConnect, onBack }: ConnectScreenProps) {
  const { t } = useI18n()
  const copy = t.connect
  const phase = state.connectPhase

  const renderPhase = (): ReactNode => {
    if (!browserSupported) {
      return (
        <>
          <ScreenHeading title={copy.title} />
          <ErrorPanel code="unsupported_browser" tryThisLabel={copy.tryThis}>
            <CopyButton
              getText={() => window.location.href}
              label={t.start.copyAddress}
              copiedLabel={t.start.addressCopied}
              failedLabel={t.start.copyFailed}
            />
          </ErrorPanel>
          <BackButton label={copy.back} onBack={onBack} />
        </>
      )
    }

    if (phase === 'error' && state.connectFailure !== null) {
      const code = state.connectFailure.code
      const isDownload = code === 'apk_download_failed' || code === 'apk_checksum_mismatch'
      return (
        <>
          <ScreenHeading title={copy.title} />
          <ErrorPanel code={code} reason={state.connectFailure.reason} tryThisLabel={copy.tryThis} />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {/* A page published with a prototype APK fails the same way every time: no "try again". */}
            {code !== 'apk_unofficial_build' && <Button onClick={onConnect}>{isDownload ? copy.retryDownload : copy.retry}</Button>}
            <BackButton label={copy.back} onBack={onBack} />
          </div>
          <ReportProblem logLines={state.logLines} />
        </>
      )
    }

    if (phase === 'waiting_authorization') {
      return (
        <>
          <ScreenHeading title={copy.waitingTitle} lead={copy.waitingBody} />
          <div className="flex justify-center sm:justify-start">
            <PhonePrompt />
          </div>
        </>
      )
    }

    if (phase === 'choosing' || phase === 'reading') {
      const title = phase === 'choosing' ? copy.choosingTitle : copy.readingTitle
      const body = phase === 'choosing' ? copy.choosingBody : copy.readingBody
      const download = state.steps.download_apk === 'running' ? (state.progress.download_apk ?? 0) : null
      return (
        <>
          <ScreenHeading title={title} lead={body} />
          <div className="flex items-center gap-4 rounded-2xl border-2 border-line-strong bg-white p-5 sm:p-6">
            <Spinner className="size-8" />
            <div className="min-w-0 flex-1 space-y-3">
              <p className="text-lg font-bold">{download === null ? title : copy.downloading(Math.round(download * 100))}</p>
              {download !== null && <ProgressBar value={download} label={t.install.steps.download_apk} />}
            </div>
          </div>
        </>
      )
    }

    return (
      <>
        <ScreenHeading title={copy.title} lead={copy.lead} />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button onClick={onConnect}>
            <Icon name="cable" />
            {copy.button}
          </Button>
          <BackButton label={copy.back} onBack={onBack} />
        </div>
        <Disclosure summary={copy.helpSummary}>
          <ul className="list-disc space-y-2 pl-5">
            {copy.helpItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Disclosure>
      </>
    )
  }

  return (
    <div className="space-y-9">
      {/* One live region that stays mounted while only its text changes: a region inserted together with its
          text (one per phase, as before) is announced unreliably. Not yet checked with a real screen reader. */}
      <p role="status" className="sr-only">
        {browserSupported ? statusText(phase, copy) : ''}
      </p>
      {renderPhase()}
    </div>
  )
}
