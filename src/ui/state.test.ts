import { describe, expect, test } from 'vitest'
import { InstallerError, STEP_ORDER } from '../core/types'
import type { DeviceInfo, InstallReport, StepId, StepStatus } from '../core/types'
import {
  allPrepareStepsTicked,
  canRemoveExtraUsers,
  canStartInstall,
  createInitialState,
  currentStageIndex,
  PREPARE_STEPS,
  wizardReducer,
} from './state'
import type { WizardAction, WizardState } from './state'

const DEVICE: DeviceInfo = {
  serial: 'TEST-SERIAL',
  manufacturer: 'Acme',
  model: 'One',
  androidRelease: '14',
  sdk: 34,
  accountCount: 0,
  deviceOwnerPackage: null,
  userCount: 1,
  extraUsers: [],
  batteryPercent: 80,
  abueloosInstalled: false,
}

function steps(status: StepStatus): Record<StepId, StepStatus> {
  return Object.fromEntries(STEP_ORDER.map((stepId) => [stepId, status])) as Record<StepId, StepStatus>
}

function reduce(state: WizardState, ...actions: readonly WizardAction[]): WizardState {
  return actions.reduce(wizardReducer, state)
}

function atPrepareDone(): WizardState {
  return reduce(
    createInitialState(),
    { type: 'started' },
    ...PREPARE_STEPS.map((stepId): WizardAction => ({ type: 'prepare_step_toggled', stepId })),
    { type: 'prepare_completed' },
  )
}

function atCheck(issues: WizardState['issues'] = []): WizardState {
  return reduce(
    atPrepareDone(),
    { type: 'connect_started' },
    { type: 'authorization_requested' },
    { type: 'device_reading' },
    { type: 'device_ready', device: DEVICE, issues },
    { type: 'mode_selected', mode: 'provision' },
  )
}

function atInstalling(): WizardState {
  return reduce(atCheck(), { type: 'ownership_confirmation_changed', confirmed: true }, { type: 'install_started' })
}

describe('prepare', () => {
  test('does not continue until every step is ticked', () => {
    const state = reduce(
      createInitialState(),
      { type: 'started' },
      { type: 'prepare_step_toggled', stepId: 'build_number' },
      { type: 'prepare_completed' },
    )
    expect(state.screen).toBe('prepare')
    expect(allPrepareStepsTicked(state)).toBe(false)
  })

  test('continues to connect once the three steps are ticked', () => {
    expect(atPrepareDone().screen).toBe('connect')
  })

  test('unticks a step that is toggled twice and never mutates the previous state', () => {
    const first = reduce(createInitialState(), { type: 'prepare_step_toggled', stepId: 'plug_cable' })
    const second = wizardReducer(first, { type: 'prepare_step_toggled', stepId: 'plug_cable' })
    expect(first.tickedSteps).toEqual(['plug_cable'])
    expect(second.tickedSteps).toEqual([])
  })
})

describe('connect', () => {
  test('walks choosing, waiting for authorization and reading before the check screen', () => {
    const choosing = wizardReducer(atPrepareDone(), { type: 'connect_started' })
    const waiting = wizardReducer(choosing, { type: 'authorization_requested' })
    const reading = wizardReducer(waiting, { type: 'device_reading' })
    expect([choosing.connectPhase, waiting.connectPhase, reading.connectPhase]).toEqual([
      'choosing',
      'waiting_authorization',
      'reading',
    ])
    expect(atCheck().screen).toBe('check')
  })

  test('shows the failure on the connect screen and logs the technical detail', () => {
    const state = reduce(atPrepareDone(), { type: 'connect_started' }, {
      type: 'connect_failed',
      failure: { code: 'device_busy', detail: 'claimInterface failed' },
    })
    expect(state.screen).toBe('connect')
    expect(state.connectPhase).toBe('error')
    expect(state.connectFailure?.code).toBe('device_busy')
    expect(state.logLines).toEqual(['error: device_busy: claimInterface failed'])
  })

  test('ignores a device that arrives when nobody is connecting', () => {
    const state = wizardReducer(atPrepareDone(), { type: 'device_ready', device: DEVICE, issues: [] })
    expect(state.screen).toBe('connect')
    expect(state.device).toBeNull()
  })

  test('cannot go back while a connection is in progress', () => {
    const state = reduce(atPrepareDone(), { type: 'connect_started' }, { type: 'went_back' })
    expect(state.screen).toBe('connect')
  })
})

describe('check', () => {
  test('new connections default to keeping data and require fresh consent after switching modes', () => {
    const issues = [{ code: 'extra_users', severity: 'block', value: '2' }] as const
    const ready = reduce(atPrepareDone(), { type: 'connect_started' }, { type: 'device_ready', device: DEVICE, issues })
    expect(ready.mode).toBe('preserve')
    expect(canRemoveExtraUsers(ready)).toBe(false)
    const approved = wizardReducer(ready, { type: 'ownership_confirmation_changed', confirmed: true })
    expect(canStartInstall(approved)).toBe(true)
    const protectedMode = wizardReducer(approved, { type: 'mode_selected', mode: 'provision' })
    expect(protectedMode.ownershipConfirmed).toBe(false)
    expect(canStartInstall(protectedMode)).toBe(false)
    const back = wizardReducer(protectedMode, { type: 'mode_selected', mode: 'preserve' })
    expect(canStartInstall(back)).toBe(false)
    expect(canRemoveExtraUsers(back)).toBe(false)
  })
  test('needs the explicit confirmation before installing', () => {
    const unconfirmed = atCheck()
    expect(canStartInstall(unconfirmed)).toBe(false)
    expect(wizardReducer(unconfirmed, { type: 'install_started' }).screen).toBe('check')
  })

  test('a blocking issue stops the install even when confirmed', () => {
    const blocked = reduce(atCheck([{ code: 'has_accounts', severity: 'block', value: '2' }]), {
      type: 'ownership_confirmation_changed',
      confirmed: true,
    })
    expect(canStartInstall(blocked)).toBe(false)
    expect(wizardReducer(blocked, { type: 'install_started' }).screen).toBe('check')
  })

  test('warnings and good news do not stop the install', () => {
    const state = reduce(
      atCheck([
        { code: 'low_battery', severity: 'warn', value: '12' },
        { code: 'already_provisioned', severity: 'info', value: 'org.abueloos.os' },
      ]),
      { type: 'ownership_confirmation_changed', confirmed: true },
    )
    expect(canStartInstall(state)).toBe(true)
  })

  test('a new check clears the previous confirmation', () => {
    const state = reduce(
      atCheck(),
      { type: 'ownership_confirmation_changed', confirmed: true },
      { type: 'connect_started' },
      { type: 'device_reading' },
      { type: 'device_ready', device: DEVICE, issues: [] },
    )
    expect(state.ownershipConfirmed).toBe(false)
  })
})

describe('install', () => {
  test('records step events, progress clamped to 0-1, and log lines', () => {
    const state = reduce(
      atInstalling(),
      { type: 'step_event', event: { stepId: 'install_apk', status: 'running', progress: 1.4 } },
      { type: 'step_event', event: { stepId: 'install_apk', status: 'ok', logLine: 'Success' } },
    )
    expect(state.steps.install_apk).toBe('ok')
    expect(state.progress.install_apk).toBe(1)
    expect(state.logLines).toEqual(['Success'])
  })

  test('a step that restarts without a figure does not show the progress of an earlier run', () => {
    const state = reduce(
      atInstalling(),
      { type: 'step_event', event: { stepId: 'download_apk', status: 'running', progress: 1 } },
      { type: 'step_event', event: { stepId: 'download_apk', status: 'ok' } },
      { type: 'step_event', event: { stepId: 'download_apk', status: 'running' } },
    )
    expect(state.progress.download_apk).toBeUndefined()
  })

  test('a report that is not ok becomes a failure with its error code', () => {
    const report: InstallReport = {
      ok: false,
      steps: steps('pending'),
      deviceOwnerConfirmed: false,
      homeRoleConfirmed: false,
      device: DEVICE,
      error: new InstallerError('device_owner_failed', 'accounts on the device', 'has_accounts'),
    }
    const state = reduce(
      atInstalling(),
      { type: 'step_event', event: { stepId: 'device_owner', status: 'running' } },
      { type: 'install_finished', report },
    )
    expect(state.screen).toBe('install')
    expect(state.installPhase).toBe('failed')
    expect(state.installFailure?.code).toBe('device_owner_failed')
    expect(state.installFailure?.reason).toBe('has_accounts')
    expect(state.steps.device_owner).toBe('failed')
    expect(canStartInstall(state)).toBe(true)
  })

  test('a rejected run stops the running step and can be retried', () => {
    const failed = reduce(
      atInstalling(),
      { type: 'step_event', event: { stepId: 'download_apk', status: 'ok' } },
      { type: 'step_event', event: { stepId: 'roles', status: 'running' } },
      { type: 'install_failed', failure: { code: 'connection_lost', detail: '' } },
    )
    expect(failed.steps.roles).toBe('failed')
    const retried = wizardReducer(failed, { type: 'install_started' })
    expect(retried.installPhase).toBe('running')
    expect(retried.steps.roles).toBe('pending')
    expect(retried.steps.download_apk).toBe('ok')
  })

  test('a successful report ends on the done screen and keeps the download the UI did itself', () => {
    const report: InstallReport = {
      ok: true,
      steps: { ...steps('ok'), download_apk: 'pending', three_button_nav: 'warn' },
      deviceOwnerConfirmed: true,
      homeRoleConfirmed: true,
      device: DEVICE,
    }
    const state = reduce(
      atInstalling(),
      { type: 'step_event', event: { stepId: 'download_apk', status: 'ok' } },
      { type: 'install_finished', report },
    )
    expect(state.screen).toBe('done')
    expect(state.steps.download_apk).toBe('ok')
    expect(state.steps.three_button_nav).toBe('warn')
  })

  test('the phone cannot be released while the install is running', () => {
    const state = wizardReducer(atInstalling(), { type: 'device_released' })
    expect(state.screen).toBe('install')
    expect(state.installPhase).toBe('running')
  })
})

describe('navigation', () => {
  test('the start screen is before the first stage of the rail', () => {
    expect(currentStageIndex('start')).toBe(-1)
    expect(currentStageIndex('prepare')).toBe(0)
    expect(currentStageIndex('done')).toBe(4)
  })

  test('restart goes back to the start and keeps only the chosen brand', () => {
    const state = reduce(atCheck(), { type: 'brand_selected', brand: 'samsung' }, { type: 'restarted' })
    expect(state).toEqual({ ...createInitialState(), brand: 'samsung' })
  })
})

describe('removing extra users', () => {
  const EXTRA = [{ code: 'extra_users', severity: 'block', value: '2' }] as const
  const RESULT = { removed: [{ id: 10, name: 'clone', type: 'profile.CLONE' }], remaining: [], probedHidden: false, logLines: ['$ pm remove-user 10 -> Success: removed user'] }

  test('offered on the check only when the phone has extra users it could count', () => {
    expect(canRemoveExtraUsers(atCheck())).toBe(false)
    expect(canRemoveExtraUsers(atCheck([...EXTRA]))).toBe(true)
    expect(canRemoveExtraUsers(atCheck([{ code: 'extra_users', severity: 'block', value: 'unknown' }]))).toBe(false)
  })

  test('runs once at a time, then keeps the result and its log through the re-check', () => {
    const running = wizardReducer(atCheck([...EXTRA]), { type: 'cleanup_started' })
    expect(running.cleanupPhase).toBe('running')
    expect(canRemoveExtraUsers(running)).toBe(false)
    const done = reduce(
      running,
      { type: 'cleanup_finished', result: RESULT },
      { type: 'connect_started' },
      { type: 'device_reading' },
      { type: 'device_ready', device: DEVICE, issues: [] },
    )
    expect(done.cleanupPhase).toBe('idle')
    expect(done.cleanupResult).toEqual(RESULT)
    expect(done.logLines).toContain(RESULT.logLines[0])
  })

  test('offered after dpm refused for several users, not after other refusals', () => {
    const failedWith = (reason: 'extra_users' | 'has_accounts'): WizardState =>
      wizardReducer(atInstalling(), { type: 'install_failed', failure: { code: 'device_owner_failed', detail: '', reason } })
    expect(canRemoveExtraUsers(failedWith('extra_users'))).toBe(true)
    expect(canRemoveExtraUsers(failedWith('has_accounts'))).toBe(false)
  })

  test('a lost phone during the removal ends it', () => {
    const lost = reduce(atCheck([...EXTRA]), { type: 'cleanup_started' }, {
      type: 'connect_failed',
      failure: { code: 'connection_lost', detail: '' },
    })
    expect(lost.cleanupPhase).toBe('idle')
    expect(lost.screen).toBe('connect')
  })
})
