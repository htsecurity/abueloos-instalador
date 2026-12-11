import { createElement } from 'react'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { STEP_ORDER } from '../core/types'
import type { DeviceInfo, InstallReport, StepId, StepStatus } from '../core/types'
import { I18nContext } from '../i18n/context'
import { es } from '../i18n/es'
import { CompatReportBlock } from './components/CompatReportBlock'
import { ErrorPanel } from './components/ErrorPanel'
import { DoneScreen } from './screens/DoneScreen'
import { InstallScreen } from './screens/InstallScreen'
import { createInitialState } from './state'
import type { WizardState } from './state'

// Screens rendered to plain HTML, in Spanish: what a person would read, without a browser.

const DEVICE: DeviceInfo = {
  serial: 'ZX1G22SECRET',
  manufacturer: 'motorola',
  model: 'moto g54 5G',
  androidRelease: '14',
  sdk: 34,
  accountCount: 0,
  deviceOwnerPackage: 'org.abueloos.os',
  userCount: 1,
  extraUsers: [],
  batteryPercent: 64,
  abueloosInstalled: true,
}
const STEPS = Object.fromEntries(STEP_ORDER.map((stepId) => [stepId, 'ok'])) as Record<StepId, StepStatus>
const REPORT: InstallReport = { ok: true, steps: STEPS, deviceOwnerConfirmed: true, homeRoleConfirmed: true, device: DEVICE }
const DONE_STATE: WizardState = { ...createInitialState(), screen: 'done', device: DEVICE, steps: STEPS, report: REPORT }
const noop = (): void => undefined

function html(element: ReactElement): string {
  const i18n = { language: 'es' as const, t: es, setLanguage: noop }
  return renderToStaticMarkup(createElement(I18nContext.Provider, { value: i18n }, element))
}

describe('the done screen', () => {
  const done = (simulated: boolean): string =>
    html(createElement(DoneScreen, { state: DONE_STATE, report: REPORT, isDemo: simulated, simulated, onRepeat: noop, onAnother: noop }))

  test('after a real install it says AbueloOS is installed and owns the phone', () => {
    expect(done(false)).toContain(es.done.title)
    expect(done(false)).toContain(es.done.lead)
  })

  test('after a simulated run it says nothing was installed, and never that the phone was converted', () => {
    expect(done(true)).toContain(es.done.demoTitle)
    expect(done(true)).toContain(es.done.demoLead)
    expect(done(true)).not.toContain(es.done.lead)
    expect(done(true)).not.toContain(`>${es.done.title}<`)
  })
})

describe('the compatibility report block', () => {
  const block = (isDemo: boolean): string => html(createElement(CompatReportBlock, { state: DONE_STATE, report: REPORT, isDemo }))

  test('offers to copy the report and opens the issue chooser, not a prefilled blank issue', () => {
    const markup = block(false)
    expect(markup).toContain(es.done.compatCopy)
    expect(markup).toContain('href="https://github.com/htsecurity/movil-abuelos/issues/new/choose"')
    expect(markup).not.toContain('issues/new?')
    expect(markup).not.toContain(DEVICE.serial)
  })

  test('in a demo there is nothing to copy or send', () => {
    expect(block(true)).not.toContain(es.done.compatCopy)
    expect(block(true)).toContain(es.done.compatDemo)
  })
})

describe('a failed install', () => {
  const failed = (failure: WizardState['installFailure']): string =>
    html(
      createElement(InstallScreen, {
        state: { ...DONE_STATE, screen: 'install', installPhase: 'failed', installFailure: failure, steps: { ...STEPS, device_owner: 'failed' } },
        onRetry: noop,
        onReconnect: noop,
        onRemoveExtraUsers: noop,
      }),
    )

  test('a Xiaomi-style refusal shows the missing setting, not the accounts explanation', () => {
    const markup = failed({ code: 'device_owner_failed', detail: 'shell_restricted: ...', reason: 'shell_restricted' })
    expect(markup).toContain('Depuración USB (Ajustes de seguridad)')
    expect(markup).not.toContain('restablece el móvil de fábrica')
    expect(markup).toContain(`>${es.install.retry}<`)
  })

  test('"several users" that no list shows: offers to look for the hidden user, saying what it deletes', () => {
    const markup = failed({ code: 'device_owner_failed', detail: 'extra_users: ...', reason: 'extra_users' })
    expect(markup).toContain(es.extraUsers.hiddenLead)
    expect(markup).toContain(es.extraUsers.warning)
    expect(markup).toContain(`>${es.extraUsers.removeHidden}<`)
  })

  test('other refusals do not offer to remove users', () => {
    const markup = failed({ code: 'device_owner_failed', detail: 'has_accounts: ...', reason: 'has_accounts' })
    expect(markup).not.toContain(es.extraUsers.removeHidden)
  })

  test('an AbueloOS that cannot be replaced has no retry button', () => {
    const markup = failed({ code: 'apk_incompatible_existing', detail: 'Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE]' })
    expect(markup).toContain(es.errors.apk_incompatible_existing.title)
    expect(markup).not.toContain(`>${es.install.retry}<`)
  })
})

describe('the error panel', () => {
  test('explains a device owner failure by its reason', () => {
    const markup = html(createElement(ErrorPanel, { code: 'device_owner_failed', reason: 'extra_users', tryThisLabel: es.connect.tryThis }))
    expect(markup).toContain(es.deviceOwnerReasons.extra_users.body)
  })
})
