import { readFileSync } from 'node:fs'
import { OFFICIAL_APK } from '../core/official-build'
import { afterEach, expect, test, vi } from 'vitest'
import { ABUELOOS_ADMIN_RECEIVER, ABUELOOS_PACKAGE, OFFICIAL_SIGNING_CERT_SHA256 } from '../core/manifest'
import { createRealClient, selectClient } from './installer-client'

const release = {
  package: ABUELOOS_PACKAGE,
  adminReceiver: ABUELOOS_ADMIN_RECEIVER,
  signingCertSha256: OFFICIAL_SIGNING_CERT_SHA256,
  signing: 'Release',
  sourceRepo: 'local',
  sourceCommit: '1234567',
  ...OFFICIAL_APK,
}

afterEach(() => { vi.unstubAllGlobals() })

test.each([
  [{ versionName: '3.4' }, 'apk_checksum_mismatch'],
  [{ versionCode: 7 }, 'apk_checksum_mismatch'],
  [{ versionCode: undefined }, 'apk_checksum_mismatch'],
  [{ size: release.size - 1 }, 'apk_checksum_mismatch'],
  [{ sha256: 'a'.repeat(64) }, 'apk_checksum_mismatch'],
  [{ signingCertSha256: '0'.repeat(64) }, 'apk_unofficial_build'],
])('rejects a switched release before requesting the APK (%j)', async (change, code) => {
  vi.stubGlobal('document', { baseURI: 'http://127.0.0.1:1234/' })
  const mock = vi.fn(async () => Response.json({ ...release, ...change }))
  vi.stubGlobal('fetch', mock)
  await expect(createRealClient().loadApk()).rejects.toMatchObject({ code })
  expect(mock).toHaveBeenCalledTimes(1)
})

test('the intended release still requires intact APK bytes', async () => {
  vi.stubGlobal('document', { baseURI: 'http://127.0.0.1:1234/' })
  const mock = vi.fn().mockResolvedValueOnce(Response.json(release)).mockResolvedValueOnce(new Response(new Uint8Array(4)))
  vi.stubGlobal('fetch', mock)
  await expect(createRealClient().loadApk()).rejects.toMatchObject({ code: 'apk_checksum_mismatch' })
  expect(mock).toHaveBeenCalledTimes(2)
})

test.each(['?demo=accounts', '?demo=update', '?demo=typo', '?demo=&emulator=true'])(
  'the offline practice route always selects simulation (%s)',
  (search) => expect(selectClient(search)).toMatchObject({ isDemo: true, isEmulator: false }),
)

test('the published package, manifest and browser agree on the official release', async () => {
  const root = new URL('../../public/apk/', import.meta.url)
  const manifest: unknown = JSON.parse(readFileSync(new URL('abueloos.apk.json', root), 'utf8'))
  expect(manifest).toMatchObject({
    ...OFFICIAL_APK, package: ABUELOOS_PACKAGE, adminReceiver: ABUELOOS_ADMIN_RECEIVER,
    signingCertSha256: OFFICIAL_SIGNING_CERT_SHA256, sourceRepo: 'https://github.com/htsecurity/movil-abuelos',
    sourceCommit: expect.stringMatching(/^[a-f0-9]{40}$/),
  })
  const bytes = new Uint8Array(readFileSync(new URL('abueloos.apk', root)))
  vi.stubGlobal('document', { baseURI: 'https://htsecurity.github.io/abueloos-instalador/' })
  const fetchApk = vi.fn().mockResolvedValueOnce(Response.json(manifest)).mockResolvedValueOnce(new Response(bytes))
  vi.stubGlobal('fetch', fetchApk)
  await expect(createRealClient().loadApk()).resolves.toMatchObject({ manifest: { sha256: OFFICIAL_APK.sha256 } })
  expect(fetchApk.mock.calls[1]?.[0]).toBe('https://htsecurity.github.io/abueloos-instalador/apk/abueloos.apk')
})
