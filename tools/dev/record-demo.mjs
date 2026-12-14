#!/usr/bin/env node
/**
 * DEV ONLY: drives the REAL wizard in Chromium against the test emulator (through tools/dev/ws-bridge.mjs),
 * records the page and the emulator screen, and cross-checks the result with plain adb.
 * It is both the browser end-to-end test and the raw footage for the demo video.
 *
 * Before:  bash tools/dev/reset-emulator.sh          (the phone must be freshly wiped)
 *          pnpm dev --port 5199 --strictPort          (in another terminal)
 *          node tools/dev/ws-bridge.mjs               (in another terminal)
 * Usage:   [DEMO_VIEWPORT=640x1000] node tools/dev/record-demo.mjs [outDir=.playwright-mcp/demo]
 *
 * Only ever talks to emulator-5580. Exits 1 if the install is not confirmed by adb.
 */
import { chromium } from '@playwright/test'
import { execFile, spawn } from 'node:child_process'
import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const SERIAL = 'emulator-5580'
const PAGE_URL = 'http://localhost:5199/?emulator'
const PACKAGE = 'org.abueloos.os'
// DEMO_VIEWPORT=640x1000 records the single-column layout, which stays readable in a vertical video.
const [viewportWidth, viewportHeight] = (process.env.DEMO_VIEWPORT ?? '1280x800').split('x').map(Number)
const VIEWPORT = { width: viewportWidth, height: viewportHeight }
const INSTALL_TIMEOUT_MS = 180_000
const READ_PAUSE_MS = 900
const DEVICE_VIDEO = '/sdcard/abueloos-demo.mp4'

const outDir = resolve(process.argv[2] ?? '.playwright-mcp/demo')
mkdirSync(outDir, { recursive: true })

const adb = async (...args) => (await run('adb', ['-s', SERIAL, ...args], { maxBuffer: 16 * 1024 * 1024 })).stdout
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const HOME_DRAW_WAIT_MS = 8000

const startedAt = Date.now()
const marks = {}
const mark = (name) => {
  marks[name] = Date.now() - startedAt
}

await adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP')
await adb('shell', 'wm', 'dismiss-keyguard').catch(() => undefined)

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: VIEWPORT,
  locale: 'es-ES',
  deviceScaleFactor: 2,
  // Playwright records at CSS-pixel scale: a larger size only pads the picture with grey.
  recordVideo: { dir: outDir, size: VIEWPORT },
})
const page = await context.newPage()
mark('pageVideoStart')
const consoleErrors = []
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text())
})
page.on('pageerror', (error) => consoleErrors.push(String(error)))

const shot = (name) => page.screenshot({ path: join(outDir, `${name}.png`) })

// Right after a wipe the phone reports "booted" before its storage is mounted: wait until it can record.
for (let attempt = 0; attempt < 30; attempt += 1) {
  const listing = await adb('shell', 'ls', '-d', '/sdcard/Download').catch(() => '')
  if (listing.includes('/sdcard/Download')) break
  await sleep(2000)
}

// The emulator's own screen, recorded on the device (max 180 s per recording).
const recorder = spawn('adb', ['-s', SERIAL, 'shell', 'screenrecord', '--time-limit', '170', DEVICE_VIDEO], { stdio: 'ignore' })
// Kept as a promise from the start: if screenrecord dies early, awaiting 'exit' later would hang forever.
const recorderExited = new Promise((done) => recorder.once('exit', done))
await sleep(1500)
if (recorder.exitCode !== null) {
  process.stderr.write('screenrecord did not start on the emulator\n')
  process.exit(2)
}
mark('deviceVideoStart')

let failure = null
try {
  await page.goto(PAGE_URL)
  await page.getByRole('heading', { name: 'Instala AbueloOS en el móvil de tus abuelos' }).waitFor()
  await page.evaluate(() => document.fonts.ready)
  mark('pageLoaded')
  await sleep(READ_PAUSE_MS * 2)
  await shot('1-start')
  await page.getByRole('button', { name: 'Empezar' }).click()

  await page.getByRole('heading', { name: 'Prepara el móvil' }).waitFor()
  await sleep(READ_PAUSE_MS)
  const checks = page.getByRole('checkbox')
  const count = await checks.count()
  for (let i = 0; i < count; i += 1) {
    await checks.nth(i).check()
    await sleep(350)
  }
  await shot('2-prepare')
  await page.getByRole('button', { name: 'Continuar' }).click()

  await page.getByRole('heading', { name: 'Conecta el móvil' }).waitFor()
  await sleep(READ_PAUSE_MS)
  await shot('3-connect')
  mark('connectClick')
  await page.getByRole('button', { name: 'Conectar el móvil' }).click()

  await page.getByRole('heading', { name: '¿Es este el móvil?' }).waitFor({ timeout: 60_000 })
  mark('checkScreen')
  await page.locator('input[value="provision"]').check()
  await sleep(READ_PAUSE_MS * 2)
  await shot('4-check')
  await page.getByRole('checkbox').check()
  await sleep(READ_PAUSE_MS)
  mark('installClick')
  await page.getByRole('button', { name: 'Instalar AbueloOS' }).click()

  await page.getByRole('heading', { name: 'Instalando AbueloOS' }).waitFor()
  mark('installScreen')
  await page.mouse.wheel(0, Number(process.env.DEMO_INSTALL_SCROLL ?? 0))
  await sleep(2500)
  await shot('5-installing')
  // The moment the page ticks "open AbueloOS on the phone": the anchor that lines up the two recordings.
  await page
    .getByRole('listitem')
    .filter({ hasText: 'Abrir AbueloOS en el móvil' })
    .filter({ hasText: 'Hecho' })
    .waitFor({ timeout: INSTALL_TIMEOUT_MS })
  mark('launchStepDone')
  await page.getByRole('heading', { name: 'Ya está' }).waitFor({ timeout: INSTALL_TIMEOUT_MS })
  mark('doneScreen')
  // A first start right after a wipe shows the splash for a few seconds: keep recording until the home is drawn.
  await sleep(HOME_DRAW_WAIT_MS)
  await shot('6-done')
} catch (error) {
  failure = error
  await shot('failure').catch(() => undefined)
}
mark('end')

await adb('shell', 'pkill', '-INT', 'screenrecord').catch(() => undefined)
await recorderExited
await sleep(1500)
await run('adb', ['-s', SERIAL, 'pull', DEVICE_VIDEO, join(outDir, 'device.mp4')]).catch(() => undefined)
await run('sh', ['-c', `adb -s ${SERIAL} exec-out screencap -p > "${join(outDir, 'device-final.png')}"`]).catch(() => undefined)

const pageVideo = page.video()
await context.close()
if (pageVideo) renameSync(await pageVideo.path(), join(outDir, 'page.webm'))
await browser.close()

// Independent check with plain adb: the page saying "Ya está" is not the proof, the phone is.
const policy = await adb('shell', 'dumpsys', 'device_policy')
const ownerBlock = policy.split('\n').slice(policy.split('\n').findIndex((line) => line.includes('Device Owner:'))).slice(0, 5).join('\n')
const homeHolders = (await adb('shell', 'cmd', 'role', 'get-role-holders', '--user', '0', 'android.app.role.HOME')).trim()
const activities = await adb('shell', 'dumpsys', 'activity', 'activities')
const resumed = (activities.split('\n').find((line) => line.includes('ResumedActivity')) ?? '').trim()

const result = {
  uiReachedDone: failure === null,
  uiError: failure ? String(failure) : null,
  deviceOwnerIsAbueloOS: ownerBlock.includes(`package=${PACKAGE}`) || ownerBlock.includes(`{${PACKAGE}/`),
  homeRoleIsAbueloOS: homeHolders.split(';').includes(PACKAGE),
  resumedActivity: resumed,
  homeHolders,
  consoleErrors,
  marksMs: marks,
}
writeFileSync(join(outDir, 'result.json'), `${JSON.stringify(result, null, 2)}\n`)
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)

const ok = result.uiReachedDone && result.deviceOwnerIsAbueloOS && result.homeRoleIsAbueloOS && consoleErrors.length === 0
process.exit(ok ? 0 : 1)
