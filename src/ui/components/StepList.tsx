import { STEP_ORDER } from '../../core/types'
import type { StepId, StepStatus } from '../../core/types'
import { useI18n } from '../../i18n/context'
import { Icon, Spinner } from './Icon'
import { ProgressBar } from './ProgressBar'

interface StepListProps {
  readonly steps: Readonly<Record<StepId, StepStatus>>
  readonly progress: Readonly<Partial<Record<StepId, number>>>
}

interface StatusIconProps {
  readonly status: StepStatus
}

const ROW: Readonly<Record<StepStatus, string>> = {
  pending: 'text-ink-mute',
  running: 'rounded-xl bg-white font-bold text-ink outline-2 outline-ink',
  ok: 'text-ink',
  warn: 'text-ink',
  failed: 'font-bold text-danger',
}

function StatusIcon({ status }: StatusIconProps) {
  if (status === 'running') return <Spinner className="size-7" />
  if (status === 'ok') {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ok text-white">
        <Icon name="check" className="size-5" />
      </span>
    )
  }
  if (status === 'warn') {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-signal text-ink">
        <Icon name="alert" className="size-5" />
      </span>
    )
  }
  if (status === 'failed') {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-danger text-white">
        <Icon name="cross" className="size-5" />
      </span>
    )
  }
  return <Icon name="circle" className="size-7 text-line-strong" />
}

/** The ten install steps as a live list, in the order the phone goes through them. */
export function StepList({ steps, progress }: StepListProps) {
  const { t } = useI18n()
  return (
    <ol aria-label={t.install.listLabel} className="space-y-1">
      {STEP_ORDER.map((stepId) => {
        const status = steps[stepId]
        const stepProgress = progress[stepId]
        const name = t.install.steps[stepId]
        return (
          <li key={stepId} className={`px-3 py-2.5 sm:px-4 ${ROW[status]}`}>
            <div className="flex items-center gap-3 sm:gap-4">
              <StatusIcon status={status} />
              <span className="min-w-0 flex-1 text-lg leading-snug">{name}</span>
              <span className={`shrink-0 text-base ${status === 'pending' ? 'sr-only' : ''}`}>
                {t.install.stepStatus[status]}
              </span>
            </div>
            {status === 'running' && stepProgress !== undefined && (
              <div className="mt-3 pl-10 sm:pl-11">
                <ProgressBar value={stepProgress} label={name} />
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
