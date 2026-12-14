import { stepsForMode } from '../../core/types'
import type { InstallMode, StepId, StepStatus } from '../../core/types'
import { useI18n } from '../../i18n/context'
import { Icon, Spinner } from './Icon'
import { ProgressBar } from './ProgressBar'

interface StepListProps {
  readonly mode: InstallMode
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

/** Only show the steps used by the selected mode. */
export function StepList({ steps, progress, mode }: StepListProps) {
  const { t } = useI18n()
  return (
    <ol aria-label={t.install.listLabel} className="space-y-1">
      {stepsForMode(mode).map((stepId) => {
        const status = steps[stepId]
        const stepProgress = progress[stepId]
        const name = t.install.steps[stepId]
        return (
          <li key={stepId} className={`px-3 py-2.5 sm:px-4 ${ROW[status]}`}>
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 compact:flex compact:flex-col compact:items-start regular:flex regular:gap-3 sm:gap-4">
              <StatusIcon status={status} />
              <span className="min-w-0 flex-1 text-lg leading-snug">{name}</span>
              <span className={`col-start-2 shrink-0 text-base compact:max-w-full ${status === 'pending' ? 'sr-only' : ''}`}>
                {t.install.stepStatus[status]}
              </span>
            </div>
            {status === 'running' && stepProgress !== undefined && (
              <div className="mt-3 pl-10 compact:pl-0 sm:pl-11">
                <ProgressBar value={stepProgress} label={name} />
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
