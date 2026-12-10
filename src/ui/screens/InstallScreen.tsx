import { STEP_ORDER } from '../../core/types'
import type { StepId } from '../../core/types'
import { useI18n } from '../../i18n/context'
import { Button } from '../components/Button'
import { Callout } from '../components/Callout'
import { ErrorPanel } from '../components/ErrorPanel'
import { ReportProblem } from '../components/ReportProblem'
import { ScreenHeading } from '../components/ScreenHeading'
import { StepList } from '../components/StepList'
import { TechnicalDetails } from '../components/TechnicalDetails'
import { errorCopyFor } from '../error-copy'
import { canRetryInstall } from '../state'
import type { WizardState } from '../state'

interface InstallScreenProps {
  readonly state: WizardState
  readonly onRetry: () => void
  readonly onReconnect: () => void
}

function findStep(state: WizardState, status: 'running' | 'failed'): StepId | undefined {
  return STEP_ORDER.find((stepId) => state.steps[stepId] === status)
}

export function InstallScreen({ state, onRetry, onReconnect }: InstallScreenProps) {
  const { t } = useI18n()
  const copy = t.install
  const failure = state.installPhase === 'failed' ? state.installFailure : null
  const runningStep = findStep(state, 'running')

  if (failure !== null) {
    const failedStep = findStep(state, 'failed')
    const canRetry = canRetryInstall(failure.code)
    return (
      <div className="space-y-9">
        <ScreenHeading title={errorCopyFor(t, failure).title} />
        <ErrorPanel
          code={failure.code}
          reason={failure.reason}
          hideTitle
          note={failedStep === undefined ? undefined : copy.stoppedAt(copy.steps[failedStep])}
          tryThisLabel={copy.tryThis}
        />
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {canRetry && <Button onClick={onRetry}>{copy.retry}</Button>}
            <Button variant={canRetry ? 'secondary' : 'primary'} onClick={onReconnect}>
              {copy.reconnect}
            </Button>
          </div>
          {canRetry && <p className="max-w-[60ch] text-base text-ink-soft">{copy.retryNote}</p>}
        </div>
        <StepList steps={state.steps} progress={state.progress} />
        <ReportProblem logLines={state.logLines} />
      </div>
    )
  }

  return (
    <div className="space-y-9">
      <ScreenHeading title={copy.title} />
      <Callout tone="warn" title={copy.keepCable}>
        <p>{copy.watchPhone}</p>
      </Callout>
      <StepList steps={state.steps} progress={state.progress} />
      <p role="status" className="sr-only">
        {runningStep === undefined ? '' : copy.steps[runningStep]}
      </p>
      <TechnicalDetails logLines={state.logLines} />
    </div>
  )
}
