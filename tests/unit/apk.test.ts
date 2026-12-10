import { createHash } from 'node:crypto'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { loadApk, sha256Hex } from '../../src/core'
import { InstallerError } from '../../src/core'

const BYTES = new Uint8Array(300_000).map((_, index) => (index * 31) % 251)
const SHA256 = createHash('sha256').update(BYTES).digest('hex')
const MANIFEST = {
  package: 'org.abueloos.os',
  adminReceiver: 'org.abueloos.os/.AbueloDeviceAdminReceiver',
  sourceRepo: 'https://github.com/htsecurity/movil-abuelos',
  sourceCommit: '130155db87ba64857cf2929635fcaf20f90c1257',
  signing: 'test key',
  sha256: SHA256,
  size: BYTES.byteLength,
}

function chunked(bytes: Uint8Array, chunkSize: number): ReadableStream<Uint8Array> {
  let offset = 0
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.byteLength) return controller.close()
      controller.enqueue(bytes.slice(offset, offset + chunkSize))
      offset += chunkSize
    },
  })
}

/** Serves a manifest and an APK body, and records the requested URLs. */
function stubSite(manifest: unknown, apk: Uint8Array | null, apkStatus = 200): string[] {
  const requested: string[] = []
  vi.stubGlobal('fetch', (input: string | URL | Request) => {
    const url = String(input)
    requested.push(url)
    if (url.endsWith('.json')) return Promise.resolve(new Response(JSON.stringify(manifest), { status: 200 }))
    return Promise.resolve(new Response(apk ? chunked(apk, 64_000) : null, { status: apkStatus }))
  })
  return requested
}

async function failure(promise: Promise<unknown>): Promise<InstallerError> {
  const error: unknown = await promise.then(
    () => new Error('expected a rejection'),
    (reason: unknown) => reason,
  )
  if (!(error instanceof InstallerError)) throw new Error(`not an InstallerError: ${String(error)}`)
  return error
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('loadApk', () => {
  test('downloads manifest and APK, reports progress and returns verified bytes', async () => {
    const requested = stubSite(MANIFEST, BYTES)
    const progress: [number, number][] = []

    const apk = await loadApk('https://example.test/instalador/', (received, total) => progress.push([received, total]))

    expect(requested).toEqual([
      'https://example.test/instalador/apk/abueloos.apk.json',
      'https://example.test/instalador/apk/abueloos.apk',
    ])
    expect(apk.manifest).toEqual(MANIFEST)
    expect(await sha256Hex(apk.bytes)).toBe(SHA256)
    expect(progress.length).toBeGreaterThan(1)
    expect(progress.at(-1)).toEqual([BYTES.byteLength, BYTES.byteLength])
    expect(progress.every(([received, total]) => received <= total && total === BYTES.byteLength)).toBe(true)
  })

  test('adds the missing slash of the base URL', async () => {
    const requested = stubSite(MANIFEST, BYTES)
    await loadApk('https://example.test/instalador')
    expect(requested[0]).toBe('https://example.test/instalador/apk/abueloos.apk.json')
  })

  test('one flipped byte is a checksum mismatch', async () => {
    const tampered = BYTES.slice()
    tampered[1000] = (tampered[1000] ?? 0) ^ 0xff
    stubSite(MANIFEST, tampered)
    expect((await failure(loadApk('/'))).code).toBe('apk_checksum_mismatch')
  })

  test('a truncated download is a checksum mismatch', async () => {
    stubSite(MANIFEST, BYTES.slice(0, 1000))
    expect((await failure(loadApk('/'))).code).toBe('apk_checksum_mismatch')
  })

  test('a download larger than the manifest says is refused', async () => {
    stubSite({ ...MANIFEST, size: 1000 }, BYTES)
    expect((await failure(loadApk('/'))).code).toBe('apk_checksum_mismatch')
  })

  test('an upper-case hash in the manifest still matches', async () => {
    stubSite({ ...MANIFEST, sha256: SHA256.toUpperCase() }, BYTES)
    await expect(loadApk('/')).resolves.toBeDefined()
  })

  test('a missing APK is a download failure', async () => {
    stubSite(MANIFEST, null, 404)
    const error = await failure(loadApk('/'))
    expect(error.code).toBe('apk_download_failed')
    expect(error.detail).toContain('HTTP 404')
  })

  test('a manifest with an unsafe package is refused before the APK is requested', async () => {
    const requested = stubSite({ ...MANIFEST, package: 'org.abueloos.os; reboot' }, BYTES)
    expect((await failure(loadApk('/'))).code).toBe('apk_download_failed')
    expect(requested).toHaveLength(1)
  })

  test('a download that stops sending data fails after the stall limit instead of waiting for ever', async () => {
    const stuck = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(BYTES.slice(0, 1000))
      },
    })
    vi.stubGlobal('fetch', (input: string | URL | Request) =>
      Promise.resolve(String(input).endsWith('.json') ? new Response(JSON.stringify(MANIFEST)) : new Response(stuck)),
    )
    const error = await failure(loadApk('/', undefined, { stallMs: 40 }))
    expect(error.code).toBe('apk_download_failed')
    expect(error.detail).toContain('no data')
  })

  test('a server that never answers the manifest request fails after the stall limit', async () => {
    vi.stubGlobal('fetch', () => new Promise<Response>(() => undefined))
    const error = await failure(loadApk('/', undefined, { stallMs: 40 }))
    expect(error.code).toBe('apk_download_failed')
    expect(error.detail).toContain('apk/abueloos.apk.json')
  })

  test('a manifest the caller refuses stops the load before the APK is requested', async () => {
    const requested = stubSite(MANIFEST, BYTES)
    const refuse = (): void => {
      throw new InstallerError('apk_unofficial_build', 'not the official build')
    }
    const error = await failure(loadApk('/', undefined, { checkManifest: refuse }))
    expect(error.code).toBe('apk_unofficial_build')
    expect(requested).toHaveLength(1)
  })

  test('a network error is a download failure', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    const error = await failure(loadApk('/'))
    expect(error.code).toBe('apk_download_failed')
    expect(error.detail).toContain('Failed to fetch')
  })
})
