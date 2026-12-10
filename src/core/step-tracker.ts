import { firstMeaningfulLine } from './text'
import { STEP_ORDER } from './types'
import type { ShellResult, StepEvent, StepId, StepStatus } from './types'

const MAX_LOG_OUTPUT = 200

function firstLine(text: string): string {
  const trimmed = firstMeaningfulLine(text)
  return trimmed.length > MAX_LOG_OUTPUT ? `${trimmed.slice(0, MAX_LOG_OUTPUT)}...` : trimmed
}

/** `$ command -> first line of output (exit N)`. */
export function formatLogLine(command: string, result: ShellResult): string {
  const output = firstLine(result.stdout) || firstLine(result.stderr)
  const exit = result.exitCode === 0 ? '' : ` (exit ${result.exitCode.toString()})`
  return output ? `$ ${command} -> ${output}${exit}` : `$ ${command}${exit || ' -> ok'}`
}

function initialStatuses(): Record<StepId, StepStatus> {
  const entries = STEP_ORDER.map((stepId): [StepId, StepStatus] => [stepId, 'pending'])
  return Object.fromEntries(entries) as Record<StepId, StepStatus>
}

/** Keeps the status of every step and tells the UI about each change. */
export class StepTracker {
  #statuses: Readonly<Record<StepId, StepStatus>> = initialStatuses()
  readonly #onEvent: (event: StepEvent) => void

  constructor(onEvent: (event: StepEvent) => void) {
    this.#onEvent = onEvent
  }

  set(stepId: StepId, status: StepStatus, logLine?: string): void {
    this.#statuses = { ...this.#statuses, [stepId]: status }
    this.#onEvent(logLine === undefined ? { stepId, status } : { stepId, status, logLine })
  }

  /** A log line for a step that keeps its current status. */
  log(stepId: StepId, logLine: string): void {
    this.#onEvent({ stepId, status: this.#statuses[stepId], logLine })
  }

  progress(stepId: StepId, progress: number): void {
    this.#onEvent({ stepId, status: this.#statuses[stepId], progress: Math.min(1, Math.max(0, progress)) })
  }

  snapshot(): Readonly<Record<StepId, StepStatus>> {
    return this.#statuses
  }
}
