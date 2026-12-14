import { useI18n } from '../../i18n/context'
import { currentStageIndex, STAGES } from '../state'
import type { Screen } from '../state'
import { Icon } from './Icon'

interface ProgressRailProps {
  readonly screen: Screen
}

type StageState = 'done' | 'current' | 'pending'

function stageState(index: number, currentIndex: number): StageState {
  if (index < currentIndex) return 'done'
  return index === currentIndex ? 'current' : 'pending'
}

const NODE: Readonly<Record<StageState, string>> = {
  done: 'border-signal bg-signal text-ink',
  current: 'border-signal bg-signal text-ink ring-4 ring-signal/30',
  pending: 'border-rail-line bg-ink text-rail-text',
}

const LABEL: Readonly<Record<StageState, string>> = {
  done: 'text-white',
  current: 'font-bold text-white',
  pending: 'text-rail-text',
}

/**
 * The five stages, always visible. The line between them is the "cable": it lights up in signal
 * yellow as far as the person has got. A row on small screens, a column from the lg breakpoint.
 */
export function ProgressRail({ screen }: ProgressRailProps) {
  const { t } = useI18n()
  const currentIndex = currentStageIndex(screen)
  const total = STAGES.length
  const currentStage = STAGES[currentIndex]

  return (
    <nav aria-label={t.rail.label}>
      <ol className="flex items-center compact:sr-only wide:flex-col wide:items-stretch">
        {STAGES.map((stage, index) => {
          const status = stageState(index, currentIndex)
          const isLast = index === total - 1
          return (
            <li
              key={stage}
              aria-current={status === 'current' ? 'step' : undefined}
              className={`flex items-center wide:flex-col wide:items-stretch ${isLast ? '' : 'flex-1 wide:flex-none'}`}
            >
              <div className="flex items-center gap-4">
                <span
                  className={`flex size-8 regular:size-9 shrink-0 items-center justify-center rounded-full border-2 text-base font-bold wide:size-10 ${NODE[status]}`}
                >
                  {status === 'done' ? <Icon name="check" className="size-5" /> : <span aria-hidden="true">{index + 1}</span>}
                </span>
                <span className={`sr-only text-lg leading-tight wide:not-sr-only ${LABEL[status]}`}>
                  {t.rail.stages[stage]}
                  <span className="sr-only"> ({t.rail[status]})</span>
                </span>
              </div>
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`mx-1 regular:mx-1.5 h-1 flex-1 rounded-full wide:mx-0 wide:my-1.5 wide:ml-[1.125rem] wide:h-9 wide:w-1 wide:flex-none ${
                    index < currentIndex ? 'bg-signal' : 'bg-rail-line'
                  }`}
                />
              )}
            </li>
          )
        })}
      </ol>
      <p className="mt-3 text-base text-rail-text wide:hidden" aria-hidden="true">
        {currentStage === undefined
          ? t.rail.notStarted(total)
          : t.rail.position(currentIndex + 1, total, t.rail.stages[currentStage])}
      </p>
    </nav>
  )
}
