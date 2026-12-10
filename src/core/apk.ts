import { parseApkManifest } from './manifest'
import { InstallerError } from './types'
import type { ApkManifest } from './types'

export type ApkProgress = (receivedBytes: number, totalBytes: number) => void

export interface LoadedApk {
  readonly manifest: ApkManifest
  readonly bytes: Uint8Array
}

export interface LoadApkOptions {
  /** Longest wait for the server's next answer or next piece of the file. Tests shorten it. */
  readonly stallMs?: number
  /** Called with the manifest before the APK is requested; throw to refuse it (see assertPublishableApk). */
  readonly checkManifest?: (manifest: ApkManifest) => void
}

const MANIFEST_PATH = 'apk/abueloos.apk.json'
const APK_PATH = 'apk/abueloos.apk'
/** A slow connection keeps sending something; half a minute of nothing at all means the download is stuck. */
const DOWNLOAD_STALL_MS = 30_000

/** Rejects with apk_download_failed when `work` takes longer than `stallMs`; `onStall` stops what was waiting. */
function failIfStalled<T>(work: Promise<T>, stallMs: number, url: string, onStall: () => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      onStall()
      reject(new InstallerError('apk_download_failed', `${url}: no data for ${Math.round(stallMs / 1000).toString()} s`))
    }, stallMs)
    work.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error instanceof Error ? error : new Error(String(error)))
      },
    )
  })
}

function withTrailingSlash(baseUrl: string): string {
  return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  // Copy into a plain ArrayBuffer: crypto.subtle does not take views over shared memory.
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes).buffer)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Throws apk_checksum_mismatch unless the bytes are exactly the APK the manifest describes. */
export async function verifyApk(bytes: Uint8Array, manifest: Pick<ApkManifest, 'sha256' | 'size'>): Promise<void> {
  if (bytes.byteLength !== manifest.size) {
    throw new InstallerError(
      'apk_checksum_mismatch',
      `size is ${bytes.byteLength.toString()} bytes, manifest says ${manifest.size.toString()}`,
    )
  }
  const actual = await sha256Hex(bytes)
  if (actual !== manifest.sha256.toLowerCase()) {
    throw new InstallerError('apk_checksum_mismatch', `sha256 is ${actual}, manifest says ${manifest.sha256}`)
  }
}

async function fetchOk(url: string, stallMs: number): Promise<Response> {
  const abort = new AbortController()
  let response: Response
  try {
    response = await failIfStalled(fetch(url, { cache: 'no-cache', signal: abort.signal }), stallMs, url, () => abort.abort())
  } catch (error) {
    if (error instanceof InstallerError) throw error
    throw new InstallerError('apk_download_failed', `${url}: ${describe(error)}`)
  }
  if (!response.ok) {
    throw new InstallerError('apk_download_failed', `${url}: HTTP ${response.status.toString()}`)
  }
  return response
}

async function fetchManifest(url: string, stallMs: number): Promise<ApkManifest> {
  const response = await fetchOk(url, stallMs)
  try {
    const raw: unknown = await failIfStalled(response.json(), stallMs, url, () => undefined)
    return parseApkManifest(raw)
  } catch (error) {
    if (error instanceof InstallerError) throw error
    throw new InstallerError('apk_download_failed', `${url}: invalid manifest (${describe(error)})`)
  }
}

interface BodyRead {
  readonly url: string
  readonly totalBytes: number
  readonly stallMs: number
  readonly onProgress?: ApkProgress
}

/**
 * Reads the body in chunks, reporting progress, and never buffers more than the manifest's size.
 * Each chunk has to arrive within the stall limit: a connection that stops half-way is a failure, not a wait.
 */
async function readBody(response: Response, { url, totalBytes, stallMs, onProgress }: BodyRead): Promise<Uint8Array> {
  if (!response.body) {
    const whole = new Uint8Array(await failIfStalled(response.arrayBuffer(), stallMs, url, () => undefined))
    onProgress?.(whole.byteLength, totalBytes)
    return whole
  }
  const bytes = new Uint8Array(totalBytes)
  const reader = response.body.getReader()
  let received = 0
  for (;;) {
    const { done, value } = await failIfStalled(reader.read(), stallMs, url, () => void reader.cancel().catch(() => undefined))
    if (done) break
    if (received + value.byteLength > totalBytes) {
      await reader.cancel()
      throw new InstallerError('apk_checksum_mismatch', `download is larger than ${totalBytes.toString()} bytes`)
    }
    bytes.set(value, received)
    received += value.byteLength
    onProgress?.(received, totalBytes)
  }
  return received === totalBytes ? bytes : bytes.subarray(0, received)
}

/**
 * Downloads `<baseUrl>apk/abueloos.apk.json` and `<baseUrl>apk/abueloos.apk` and checks the APK against the manifest
 * (size and SHA-256). Nothing is returned unless the bytes match.
 * Fails with apk_download_failed when the server stops answering, instead of waiting for ever.
 */
export async function loadApk(baseUrl: string, onProgress?: ApkProgress, options: LoadApkOptions = {}): Promise<LoadedApk> {
  const stallMs = options.stallMs ?? DOWNLOAD_STALL_MS
  const base = withTrailingSlash(baseUrl)
  const manifest = await fetchManifest(`${base}${MANIFEST_PATH}`, stallMs)
  options.checkManifest?.(manifest)
  const apkUrl = `${base}${APK_PATH}`
  const response = await fetchOk(apkUrl, stallMs)

  let bytes: Uint8Array
  try {
    bytes = await readBody(response, { url: apkUrl, totalBytes: manifest.size, stallMs, onProgress })
  } catch (error) {
    if (error instanceof InstallerError) throw error
    throw new InstallerError('apk_download_failed', `${apkUrl}: ${describe(error)}`)
  }
  await verifyApk(bytes, manifest)
  return { manifest, bytes }
}
