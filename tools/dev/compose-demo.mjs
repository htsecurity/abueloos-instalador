#!/usr/bin/env node
/**
 * DEV ONLY: turns the footage of tools/dev/record-demo.mjs (DEMO_VIEWPORT=640x1000) into one vertical
 * 1080x1350 video: the web page on the left, the emulator's screen on the right, real speed, no sound.
 * The frame and the end card are rendered from HTML with the project's own fonts.
 *
 * Usage: node tools/dev/compose-demo.mjs [footageDir=.playwright-mcp/demo-v] [out=media/abueloos-instalador-emulador.mp4]
 */
import { chromium } from '@playwright/test'
import { execFile } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const footage = resolve(process.argv[2] ?? '.playwright-mcp/demo-v')
const out = resolve(process.argv[3] ?? 'media/abueloos-instalador-emulador.mp4')
mkdirSync(dirname(out), { recursive: true })

const CANVAS = { width: 1080, height: 1350 }
const PAGE = { x: 30, y: 175, width: 640, height: 1000 }
const PHONE = { x: 690, y: 275, width: 360, height: 800 }
const FPS = 30
/** Extra margin after the page reports it has loaded, so the first frame of the video is never blank. */
const AFTER_LOAD_MARGIN_S = 0.25
const HOLD_AFTER_DONE_S = 3.2
const END_CARD_S = 2.8
/** How long the finished home screen stays on before the end card. */
const HOLD_AFTER_HOME_S = 2.6
const SCENE_THRESHOLD = 0.05

/** Embedded as a data URL: a page made with setContent() may not load file:// fonts. */
const fontUrl = (family) => {
  const file = join(root, 'node_modules/@fontsource-variable', family, 'files', `${family}-latin-wght-normal.woff2`)
  return `data:font/woff2;base64,${readFileSync(file).toString('base64')}`
}

const css = `
  @font-face { font-family: 'AHN'; src: url('${fontUrl('atkinson-hyperlegible-next')}') format('woff2'); font-weight: 200 800; }
  * { box-sizing: border-box; margin: 0; }
  body { width: ${CANVAS.width}px; height: ${CANVAS.height}px; background: #0E1B3D; color: #f4f6fb; font-family: 'AHN', sans-serif; position: relative; overflow: hidden; }
  .abs { position: absolute; }
  .signal { color: #FFC21A; }
`

const frameHtml = `<!doctype html><meta charset="utf-8"><style>${css}
  h1 { left: 30px; top: 34px; font-size: 50px; font-weight: 800; letter-spacing: -0.01em; line-height: 1.05; }
  .sub { left: 30px; top: 104px; font-size: 27px; font-weight: 500; }
  .slot { background: #08122b; border-radius: 6px; }
  .phone { border: 6px solid #f4f6fb; border-radius: 30px; }
  .tag { font-size: 24px; font-weight: 800; letter-spacing: 0.06em; text-align: center; }
  .foot { left: 30px; right: 30px; top: 1200px; font-size: 29px; line-height: 1.32; font-weight: 500; }
  .foot b { font-weight: 800; }
</style>
<h1 class="abs">Instalar AbueloOS desde una página web</h1>
<p class="abs sub signal">A la izquierda, la web. A la derecha, la pantalla del móvil.</p>
<div class="abs slot" style="left:${PAGE.x}px;top:${PAGE.y}px;width:${PAGE.width}px;height:${PAGE.height}px"></div>
<p class="abs tag signal" style="left:${PHONE.x - 6}px;top:${PHONE.y - 52}px;width:${PHONE.width + 12}px">EL MÓVIL (EMULADOR)</p>
<div class="abs slot phone" style="left:${PHONE.x - 6}px;top:${PHONE.y - 6}px;width:${PHONE.width + 12}px;height:${PHONE.height + 12}px"></div>
<p class="abs foot"><b class="signal">Grabación real, a velocidad real,</b> en un emulador de Android 14. Todavía sin probar con un móvil de verdad por cable.</p>`

const endHtml = `<!doctype html><meta charset="utf-8"><style>${css}
  .wrap { left: 70px; right: 70px; top: 400px; }
  h1 { font-size: 86px; font-weight: 800; line-height: 1.04; letter-spacing: -0.015em; }
  p { margin-top: 44px; font-size: 46px; line-height: 1.25; font-weight: 500; }
  .who { left: 70px; bottom: 80px; font-size: 34px; font-weight: 700; }
</style>
<div class="abs wrap"><h1>¿Tienes un Android viejo en un cajón?</h1><p class="signal">Busco gente que lo pruebe en móviles de verdad.</p></div>
<p class="abs who">@htsecuritydev · gratis y open source</p>`

async function renderPng(browser, html, path) {
  const page = await browser.newPage({ viewport: CANVAS })
  await page.setContent(html)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path })
  await page.close()
}

/** Every big picture change in the phone recording, as { time (s), score }. */
async function sceneChanges(video) {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-i', video, '-vf', `select='gt(scene,${SCENE_THRESHOLD})',metadata=print`, '-f', 'null', '-'])
  const changes = [...stderr.matchAll(/pts_time:([\d.]+)[\s\S]*?lavfi\.scene_score=([\d.]+)/g)].map((match) => ({
    time: Number(match[1]),
    score: Number(match[2]),
  }))
  if (changes.length === 0) throw new Error('no scene change found in the phone recording')
  return changes
}

const marks = JSON.parse(readFileSync(join(footage, 'result.json'), 'utf8')).marksMs
const pageVideo = join(footage, 'page.webm')
const phoneVideo = join(footage, 'device.mp4')
const framePng = join(footage, 'frame.png')
const endPng = join(footage, 'end.png')

const browser = await chromium.launch()
await renderPng(browser, frameHtml, framePng)
await renderPng(browser, endHtml, endPng)
await browser.close()

const doneOnPage = (marks.doneScreen - marks.pageVideoStart) / 1000
const changes = await sceneChanges(phoneVideo)
// The biggest change is AbueloOS taking the screen (its splash); the last one is its home screen drawn.
const launchOnPhone = changes.reduce((best, change) => (change.score > best.score ? change : best)).time
const homeOnPhone = changes[changes.length - 1].time
const launchOnPage = (marks.launchStepDone - marks.pageVideoStart) / 1000
const SKIP_BLANK_START_S = (marks.pageLoaded - marks.pageVideoStart) / 1000 + AFTER_LOAD_MARGIN_S
// phone time + phoneDelay = page time
const phoneDelay = launchOnPage - launchOnPhone
const mainEnd = Math.max(doneOnPage + HOLD_AFTER_DONE_S, homeOnPhone + phoneDelay + HOLD_AFTER_HOME_S)
const mainLength = mainEnd - SKIP_BLANK_START_S
const phoneLead = phoneDelay - SKIP_BLANK_START_S
const phoneFilter =
  phoneLead >= 0
    ? `tpad=start_mode=clone:start_duration=${phoneLead.toFixed(3)}:stop_mode=clone:stop_duration=60`
    : `trim=start=${(-phoneLead).toFixed(3)},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=60`

const filter = [
  `[1:v]trim=start=${SKIP_BLANK_START_S},setpts=PTS-STARTPTS,fps=${FPS},scale=${PAGE.width}:${PAGE.height}:flags=lanczos,tpad=stop_mode=clone:stop_duration=60[page]`,
  `[2:v]fps=${FPS},${phoneFilter},scale=${PHONE.width}:${PHONE.height}:flags=lanczos[phone]`,
  `[0:v][page]overlay=${PAGE.x}:${PAGE.y}[withPage]`,
  `[withPage][phone]overlay=${PHONE.x}:${PHONE.y},trim=duration=${mainLength.toFixed(3)},setpts=PTS-STARTPTS[main]`,
  `[3:v]fps=${FPS},trim=duration=${END_CARD_S},setpts=PTS-STARTPTS[end]`,
  `[main][end]concat=n=2:v=1:a=0,format=yuv420p[video]`,
].join(';')

await run(
  'ffmpeg',
  [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-loop', '1', '-framerate', String(FPS), '-i', framePng,
    '-i', pageVideo,
    '-i', phoneVideo,
    '-loop', '1', '-framerate', String(FPS), '-i', endPng,
    '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
    '-filter_complex', filter,
    '-map', '[video]', '-map', '4:a',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '64k', '-shortest', '-movflags', '+faststart',
    out,
  ],
  { maxBuffer: 64 * 1024 * 1024 },
)

process.stdout.write(
  `${JSON.stringify({ out, seconds: Number((mainLength + END_CARD_S).toFixed(1)), launchOnPhone, homeOnPhone, launchOnPage, doneOnPage, phoneDelay: Number(phoneDelay.toFixed(2)) }, null, 2)}\n`,
)
