import { afterEach, describe, expect, test, vi } from 'vitest'
import { STEP_ORDER } from '../core/types'
import type { DeviceInfo, InstallReport, StepId, StepStatus } from '../core/types'
import { en } from '../i18n/en'
import { es } from '../i18n/es'
import { detectLanguage, rememberLanguage } from '../i18n/language'
import { buildCompatReport } from './compat-report'
import { parseDemoScenario } from './demo-client'
import { selectClient } from './installer-client'

const SERIAL = 'ZX1G22SECRET'

const DEVICE: DeviceInfo = {
  serial: SERIAL,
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

const REPORT: InstallReport = {
  ok: true,
  steps: STEPS,
  deviceOwnerConfirmed: true,
  homeRoleConfirmed: false,
  device: DEVICE,
}

describe('buildCompatReport', () => {
  test('titles the issue with brand, model and Android version', () => {
    const report = buildCompatReport({ device: DEVICE, report: REPORT, steps: STEPS, t: es })
    expect(report.title).toBe('Funciona en motorola moto g54 5G (Android 14)')
  })

  test('never includes the serial number, in the body or in the address', () => {
    const report = buildCompatReport({ device: DEVICE, report: REPORT, steps: STEPS, t: es })
    expect(report.body).toContain('AbueloOS 3.4.1 (APK 8)')
    expect(report.body).toContain('Tras reiniciar')
    expect(report.body).not.toContain(SERIAL)
    expect(decodeURIComponent(report.url)).not.toContain(SERIAL)
  })

  test('lists the result of every step and both confirmations', () => {
    const report = buildCompatReport({
      device: DEVICE,
      report: REPORT,
      steps: { ...STEPS, three_button_nav: 'warn' },
      t: es,
    })
    for (const stepId of STEP_ORDER) expect(report.body).toContain(es.install.steps[stepId])
    expect(report.body).toContain('Poner los tres botones clásicos de abajo: Hecho con aviso')
    expect(report.body).toContain('Dueño del móvil confirmado: sí')
    expect(report.body).toContain('Pantalla de inicio confirmada: no')
  })

  test('links to the issue chooser of the AbueloOS repository, with nothing prefilled', () => {
    // The repository disables blank issues, so a ?title=&body= link loses the report for everyone without
    // write access. Until it has a form for this, the person copies the text and pastes it.
    const report = buildCompatReport({ device: DEVICE, report: REPORT, steps: STEPS, t: en })
    expect(report.url).toBe('https://github.com/htsecurity/movil-abuelos/issues/new/choose')
    expect(report.title).toBe('Works on motorola moto g54 5G (Android 14)')
  })

  test('the text to copy is the title followed by the body', () => {
    const report = buildCompatReport({ device: DEVICE, report: REPORT, steps: STEPS, t: es })
    expect(report.clipboardText).toBe(`${report.title}\n\n${report.body}`)
    expect(report.clipboardText).not.toContain(SERIAL)
  })
})

describe('client selection', () => {
  test('uses the real client when the address has no demo parameter', () => {
    expect(selectClient('').isDemo).toBe(false)
    expect(selectClient('?lang=es').isDemo).toBe(false)
  })

  test('any demo parameter selects the demo, even empty or unknown', () => {
    expect(selectClient('?demo=ok').isDemo).toBe(true)
    expect(selectClient('?demo').isDemo).toBe(true)
    expect(selectClient('?demo=nonsense').isDemo).toBe(true)
    expect(parseDemoScenario('nonsense')).toBe('ok')
    expect(parseDemoScenario('owner-fail')).toBe('owner-fail')
  })

  test('the unsupported scenario reports a browser without WebUSB', () => {
    expect(selectClient('?demo=unsupported').client.isSupported()).toBe(false)
  })

  test('the simulated owner failure carries the accounts reason, like the real core does', async () => {
    const client = selectClient('?demo=owner-fail&fast').client
    const session = await client.connect()
    const apk = await client.loadApk()
    const report = await client.runInstall(session, apk.bytes, apk.manifest, () => undefined, { mode: 'provision' })
    expect(report.error).toMatchObject({ code: 'device_owner_failed', reason: 'has_accounts' })
  })
})

describe('language', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  test.each(['es-ES', 'it-IT', 'en-GB'])('starts in Spanish regardless of browser language (%s)', (language) => {
    vi.stubGlobal('navigator', { language })
    vi.stubGlobal('window', { localStorage: { getItem: () => null } })
    expect(detectLanguage()).toBe('es')
  })

  test('keeps an explicit choice across visits', () => {
    const saved = new Map<string, string>()
    vi.stubGlobal('window', { localStorage: { getItem: saved.get.bind(saved), setItem: saved.set.bind(saved) } })
    rememberLanguage('en')
    expect(detectLanguage()).toBe('en')
    rememberLanguage('es')
    expect(detectLanguage()).toBe('es')
  })

  test('uses Spanish if preferences are unavailable', () => {
    vi.stubGlobal('window', { localStorage: { getItem: () => { throw new Error('blocked') } } })
    expect(detectLanguage()).toBe('es')
  })
})

describe('laboratory scenarios for the open edition', () => {
  test('previous simple installation is distinct from a managed phone', async () => {
    const { client, isDemo } = selectClient('?demo=update&fast')
    expect(isDemo).toBe(true)
    const session = await client.connect()
    const result = await client.inspect(session)
    expect(result.abueloosInstalled).toBe(true)
    expect(result.deviceOwnerPackage).toBeNull()
    await session.close()
  })
})
