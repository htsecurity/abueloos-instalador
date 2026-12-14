import { STEP_ORDER } from '../core/types'
import { issuesForMode } from '../core/preflight'
import type {
  DeviceInfo,
  DeviceOwnerFailureReason,
  InstallerErrorCode,
  InstallReport,
  InstallMode,
  PreflightIssue,
  StepEvent,
  StepId,
  StepStatus,
  UserCleanupResult,
} from '../core/types'

/** The wizard screens. 'start' comes before the five stages shown in the progress rail. */
export type Screen = 'start' | 'prepare' | 'connect' | 'check' | 'install' | 'done'

export const STAGES = ['prepare', 'connect', 'check', 'install', 'done'] as const
export type StageId = (typeof STAGES)[number]

export const PHONE_BRANDS = ['xiaomi', 'samsung', 'motorola', 'generic'] as const
export type PhoneBrand = (typeof PHONE_BRANDS)[number]

export const PREPARE_STEPS = [
  'build_number',
  'usb_debugging',
  'plug_cable',
] as const
export type PrepareStepId = (typeof PREPARE_STEPS)[number]

export type ConnectPhase = 'idle' | 'choosing' | 'waiting_authorization' | 'reading' | 'error'
export type InstallPhase = 'idle' | 'running' | 'failed'
export type CleanupPhase = 'idle' | 'running'
/** Value of a preflight issue whose number the phone did not give (see UNKNOWN_VALUE in the core). */
const UNKNOWN_COUNT = 'unknown'

export interface Failure {
  readonly code: InstallerErrorCode
  /** Raw technical detail. Only ever shown inside "technical details". */
  readonly detail: string
  /** Why the device owner step failed, when the core knows. Picks the explanation shown; never the raw detail. */
  readonly reason?: DeviceOwnerFailureReason
}

export interface WizardState {
  readonly mode: InstallMode
  readonly screen: Screen
  readonly brand: PhoneBrand
  readonly tickedSteps: readonly PrepareStepId[]
  readonly connectPhase: ConnectPhase
  readonly connectFailure: Failure | null
  readonly device: DeviceInfo | null
  readonly issues: readonly PreflightIssue[]
  readonly ownershipConfirmed: boolean
  readonly installPhase: InstallPhase
  readonly installFailure: Failure | null
  readonly steps: Readonly<Record<StepId, StepStatus>>
  /** 0-1 progress of the steps that report it. */
  readonly progress: Readonly<Partial<Record<StepId, number>>>
  readonly logLines: readonly string[]
  readonly report: InstallReport | null
  /** Removing extra users (a work profile, clone apps…) so Android lets AbueloOS become the device owner. */
  readonly cleanupPhase: CleanupPhase
  /** What the last removal did. Kept across the re-check that follows it, so the screen can say what happened. */
  readonly cleanupResult: UserCleanupResult | null
}

export type WizardAction =
  | { readonly type: 'mode_selected'; readonly mode: InstallMode }
  | { readonly type: 'started' }
  | { readonly type: 'went_back' }
  | { readonly type: 'brand_selected'; readonly brand: PhoneBrand }
  | { readonly type: 'prepare_step_toggled'; readonly stepId: PrepareStepId }
  | { readonly type: 'prepare_completed' }
  | { readonly type: 'connect_started' }
  | { readonly type: 'authorization_requested' }
  | { readonly type: 'device_reading' }
  | { readonly type: 'device_ready'; readonly device: DeviceInfo; readonly issues: readonly PreflightIssue[] }
  | { readonly type: 'connect_failed'; readonly failure: Failure }
  | { readonly type: 'device_released' }
  | { readonly type: 'ownership_confirmation_changed'; readonly confirmed: boolean }
  | { readonly type: 'install_started' }
  | { readonly type: 'step_event'; readonly event: StepEvent }
  | { readonly type: 'install_finished'; readonly report: InstallReport }
  | { readonly type: 'install_failed'; readonly failure: Failure }
  | { readonly type: 'cleanup_started' }
  | { readonly type: 'cleanup_finished'; readonly result: UserCleanupResult }
  | { readonly type: 'restarted' }

const MAX_LOG_LINES = 400

function allSteps(status: StepStatus): Record<StepId, StepStatus> {
  const entries = STEP_ORDER.map((stepId): [StepId, StepStatus] => [stepId, status])
  return Object.fromEntries(entries) as Record<StepId, StepStatus>
}

export function createInitialState(): WizardState {
  return {
    screen: 'start',
    mode: 'preserve',
    brand: 'generic',
    tickedSteps: [],
    connectPhase: 'idle',
    connectFailure: null,
    device: null,
    issues: [],
    ownershipConfirmed: false,
    installPhase: 'idle',
    installFailure: null,
    steps: allSteps('pending'),
    progress: {},
    logLines: [],
    report: null,
    cleanupPhase: 'idle',
    cleanupResult: null,
  }
}

export function allPrepareStepsTicked(state: WizardState): boolean {
  return PREPARE_STEPS.every((stepId) => state.tickedSteps.includes(stepId))
}

export function hasBlockingIssue(state: WizardState): boolean {
  return issuesForMode(state.issues, state.mode).some((issue) => issue.severity === 'block')
}

/** True when the person may start (or retry) the install from the current screen. */
export function canStartInstall(state: WizardState): boolean {
  if (state.device === null || isConnecting(state) || state.cleanupPhase !== 'idle') return false
  if (state.screen === 'check') return state.ownershipConfirmed && !hasBlockingIssue(state)
  return state.screen === 'install' && state.installPhase === 'failed'
}

/**
 * True when the page may offer to remove extra users: the check found some, or dpm refused for "several users"
 * (then the users may be hidden from every list, and the page offers to look for the hidden one).
 */
export function canRemoveExtraUsers(state: WizardState): boolean {
  if (state.mode !== 'provision' || state.issues.some(issue => issue.severity === 'block' && issue.code !== 'extra_users')) return false
  if (state.device === null || state.cleanupPhase !== 'idle' || isConnecting(state)) return false
  if (state.screen === 'check') return state.issues.some((issue) => issue.code === 'extra_users' && issue.value !== UNKNOWN_COUNT)
  return state.screen === 'install' && state.installPhase === 'failed' && state.installFailure?.reason === 'extra_users'
}

/** Failures where the phone is no longer reachable: retrying on the same connection cannot work. */
const NEEDS_RECONNECT: readonly InstallerErrorCode[] = [
  'connection_lost',
  'unauthorized',
  'device_busy',
  'usb_access_denied',
  'no_device_selected',
  'unsupported_browser',
  'preflight_blocked',
]
/** Failures that repeat identically however many times the install is retried. */
const RETRY_CANNOT_HELP: readonly InstallerErrorCode[] = ['apk_incompatible_existing', 'apk_unofficial_build']

/** True when pressing "Retry" on the failed install can change the outcome. */
export function canRetryInstall(code: InstallerErrorCode): boolean {
  return !NEEDS_RECONNECT.includes(code) && !RETRY_CANNOT_HELP.includes(code)
}

export function isConnecting(state: WizardState): boolean {
  return (
    state.connectPhase === 'choosing' ||
    state.connectPhase === 'waiting_authorization' ||
    state.connectPhase === 'reading'
  )
}

/** Index of the stage shown as current in the rail, or -1 on the start screen. */
export function currentStageIndex(screen: Screen): number {
  return screen === 'start' ? -1 : STAGES.indexOf(screen)
}

function appendLog(lines: readonly string[], line: string | undefined): readonly string[] {
  if (line === undefined || line === '') return lines
  return [...lines, line].slice(-MAX_LOG_LINES)
}

function failureLogLine(failure: Failure): string {
  return failure.detail === '' ? `error: ${failure.code}` : `error: ${failure.code}: ${failure.detail}`
}

/** Progress of one step: the clamped value of the event, or nothing when the event carries none. */
function progressAfter(state: WizardState, event: StepEvent): Readonly<Partial<Record<StepId, number>>> {
  if (event.progress !== undefined) {
    return { ...state.progress, [event.stepId]: Math.min(1, Math.max(0, event.progress)) }
  }
  // A step that (re)starts without a figure must not show the bar of an earlier run.
  if (event.status !== 'running' || state.steps[event.stepId] === 'running') return state.progress
  return Object.fromEntries(Object.entries(state.progress).filter(([stepId]) => stepId !== event.stepId))
}

function applyStepEvent(state: WizardState, event: StepEvent): WizardState {
  const progress = progressAfter(state, event)
  return {
    ...state,
    steps: { ...state.steps, [event.stepId]: event.status },
    progress,
    logLines: appendLog(state.logLines, event.logLine),
  }
}

/** Steps still marked as running when a run dies are shown as failed, never as spinning forever. */
function stopRunningSteps(steps: Readonly<Record<StepId, StepStatus>>): Record<StepId, StepStatus> {
  const entries = STEP_ORDER.map((stepId): [StepId, StepStatus] => [
    stepId,
    steps[stepId] === 'running' ? 'failed' : steps[stepId],
  ])
  return Object.fromEntries(entries) as Record<StepId, StepStatus>
}

/** The report wins, except for steps it never touched (the UI downloads the APK itself). */
function mergeReportedSteps(
  current: Readonly<Record<StepId, StepStatus>>,
  reported: Readonly<Record<StepId, StepStatus>>,
): Record<StepId, StepStatus> {
  const entries = STEP_ORDER.map((stepId): [StepId, StepStatus] => [
    stepId,
    reported[stepId] === 'pending' ? current[stepId] : reported[stepId],
  ])
  return Object.fromEntries(entries) as Record<StepId, StepStatus>
}

function goBack(state: WizardState): WizardState {
  if (state.screen === 'prepare') return { ...state, screen: 'start' }
  if (state.screen === 'connect' && !isConnecting(state)) {
    return { ...state, screen: 'prepare', connectPhase: 'idle', connectFailure: null }
  }
  return state
}

function failInstall(state: WizardState, failure: Failure): WizardState {
  return {
    ...state,
    screen: 'install',
    installPhase: 'failed',
    installFailure: failure,
    steps: stopRunningSteps(state.steps),
    logLines: appendLog(state.logLines, failureLogLine(failure)),
  }
}

export function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case 'mode_selected':
      if (state.screen !== 'check' || isConnecting(state) || state.cleanupPhase !== 'idle') return state
      if (state.issues.some(issue => issue.code === 'already_provisioned' || issue.code === 'other_device_owner')) return state
      return { ...state, mode: action.mode, ownershipConfirmed: false }
    case 'started':
      return state.screen === 'start' ? { ...state, screen: 'prepare' } : state

    case 'went_back':
      return goBack(state)

    case 'brand_selected':
      return { ...state, brand: action.brand }

    case 'prepare_step_toggled': {
      const ticked = state.tickedSteps.includes(action.stepId)
      const tickedSteps = ticked
        ? state.tickedSteps.filter((stepId) => stepId !== action.stepId)
        : [...state.tickedSteps, action.stepId]
      return { ...state, tickedSteps }
    }

    case 'prepare_completed':
      return state.screen === 'prepare' && allPrepareStepsTicked(state) ? { ...state, screen: 'connect' } : state

    case 'connect_started':
      // From 'check' this is a re-check of the phone that is already connected.
      if (state.screen !== 'connect' && state.screen !== 'check') return state
      return { ...state, connectPhase: 'choosing', connectFailure: null }

    case 'authorization_requested':
      return state.connectPhase === 'choosing' ? { ...state, connectPhase: 'waiting_authorization' } : state

    case 'device_reading':
      return isConnecting(state) ? { ...state, connectPhase: 'reading' } : state

    case 'device_ready':
      if (!isConnecting(state)) return state
      return {
        ...state,
        screen: 'check',
        mode: 'preserve',
        connectPhase: 'idle',
        connectFailure: null,
        device: action.device,
        issues: action.issues,
        ownershipConfirmed: false,
        installPhase: 'idle',
        installFailure: null,
      }

    case 'connect_failed':
      if (state.screen === 'install' && state.installPhase === 'running') return state
      return {
        ...state,
        screen: 'connect',
        connectPhase: 'error',
        connectFailure: action.failure,
        ownershipConfirmed: false,
        cleanupPhase: 'idle',
        logLines: appendLog(state.logLines, failureLogLine(action.failure)),
      }

    case 'device_released':
      if (state.screen === 'install' && state.installPhase === 'running') return state
      return {
        ...state,
        screen: 'connect',
        connectPhase: 'idle',
        connectFailure: null,
        device: null,
        issues: [],
        ownershipConfirmed: false,
        installPhase: 'idle',
        installFailure: null,
        report: null,
        cleanupPhase: 'idle',
        cleanupResult: null,
      }

    case 'ownership_confirmation_changed':
      return state.screen === 'check' ? { ...state, ownershipConfirmed: action.confirmed } : state

    case 'install_started': {
      if (!canStartInstall(state)) return state
      const downloaded = state.steps.download_apk === 'ok'
      return {
        ...state,
        screen: 'install',
        installPhase: 'running',
        installFailure: null,
        report: null,
        steps: { ...allSteps('pending'), download_apk: downloaded ? 'ok' : 'pending' },
        progress: {},
      }
    }

    case 'step_event':
      return applyStepEvent(state, action.event)

    case 'install_finished': {
      if (state.installPhase !== 'running') return state
      if (!action.report.ok) {
        const error = action.report.error
        const failed = failInstall(state, { code: error?.code ?? 'unknown', detail: error?.detail ?? '', reason: error?.reason })
        return { ...failed, report: action.report }
      }
      return {
        ...state,
        screen: 'done',
        installPhase: 'idle',
        installFailure: null,
        steps: mergeReportedSteps(state.steps, action.report.steps),
        report: action.report,
      }
    }

    case 'install_failed':
      return state.installPhase === 'running' ? failInstall(state, action.failure) : state

    case 'cleanup_started':
      return canRemoveExtraUsers(state) ? { ...state, cleanupPhase: 'running', cleanupResult: null } : state

    case 'cleanup_finished':
      if (state.cleanupPhase !== 'running') return state
      return {
        ...state,
        cleanupPhase: 'idle',
        cleanupResult: action.result,
        logLines: action.result.logLines.reduce(appendLog, state.logLines),
      }

    case 'restarted':
      return { ...createInitialState(), brand: state.brand }
  }
}
