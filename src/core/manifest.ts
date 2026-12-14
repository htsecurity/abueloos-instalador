import { z } from 'zod'
import { OFFICIAL_SIGNING_CERT_SHA256 } from './official-build'
import { InstallerError } from './types'
import type { ApkManifest } from './types'

// zod probes `new Function` when a schema is built, which a Content-Security-Policy without 'unsafe-eval'
// reports as a violation. The published page ships such a policy (vite.config.ts), so the probe is switched off.
z.config({ jitless: true })

/** The app this installer provisions. Used when no manifest is at hand (first look at a phone). */
export const ABUELOOS_PACKAGE = 'org.abueloos.os'
/** The only component this installer ever makes device owner (same as scripts/provision_phone.sh). */
export const ABUELOOS_ADMIN_RECEIVER = `${ABUELOOS_PACKAGE}/.AbueloDeviceAdminReceiver`
export { OFFICIAL_SIGNING_CERT_SHA256 }

/**
 * Java package-name characters only: nothing a shell could interpret. Both values end up inside
 * `adb shell` command strings, so they are checked here, before any interpolation.
 */
const SEGMENT = '[A-Za-z][A-Za-z0-9_]*'
export const PACKAGE_NAME_PATTERN = new RegExp(`^${SEGMENT}(\\.${SEGMENT})+$`)
/** `<package>/.Receiver` or `<package>/fully.qualified.Receiver`. */
export const ADMIN_RECEIVER_PATTERN = new RegExp(`^${SEGMENT}(\\.${SEGMENT})+/\\.?${SEGMENT}(\\.${SEGMENT})*$`)

const MAX_NAME_LENGTH = 255
const MAX_APK_BYTES = 512 * 1024 * 1024

export function isSafePackageName(value: string): boolean {
  return value.length <= MAX_NAME_LENGTH && PACKAGE_NAME_PATTERN.test(value)
}

export function isSafeAdminReceiver(packageName: string, adminReceiver: string): boolean {
  return (
    adminReceiver.length <= 2 * MAX_NAME_LENGTH &&
    ADMIN_RECEIVER_PATTERN.test(adminReceiver) &&
    adminReceiver.startsWith(`${packageName}/`)
  )
}

/** Throws unless the package and its admin receiver are safe to put inside a shell command. */
export function assertSafeIdentity(packageName: string, adminReceiver: string): void {
  if (!isSafePackageName(packageName)) {
    throw new InstallerError('unknown', 'manifest: package is not a valid Android package name')
  }
  if (!isSafeAdminReceiver(packageName, adminReceiver)) {
    throw new InstallerError('unknown', 'manifest: adminReceiver is not a component of the package')
  }
}

const SHA256_HEX = /^[0-9a-f]{64}$/i

/**
 * The manifest is a file next to the APK, so it cannot be the authority for WHICH app becomes device owner:
 * package and receiver are pinned here, and a manifest for any other app is refused. (The pattern checks in
 * assertSafeIdentity stay as the shell-safety layer for the values that are interpolated into commands.)
 */
export const apkManifestSchema = z.object({
  package: z.literal(ABUELOOS_PACKAGE),
  adminReceiver: z.literal(ABUELOOS_ADMIN_RECEIVER),
  sourceRepo: z.string().min(1).max(500),
  sourceCommit: z.string().regex(/^[0-9a-f]{7,64}$/i),
  signing: z.string().max(500),
  signingCertSha256: z.string().regex(SHA256_HEX).optional(),
  sha256: z.string().regex(SHA256_HEX),
  size: z.number().int().positive().max(MAX_APK_BYTES),
  versionName: z.string().min(1).max(64).optional(),
  versionCode: z.number().int().positive().optional(),
})

export function parseApkManifest(raw: unknown): ApkManifest {
  return apkManifestSchema.parse(raw)
}

/** True only for an APK that declares the pinned official signing certificate. Never true while there is no pin. */
export function isOfficialBuild(
  manifest: Pick<ApkManifest, 'signingCertSha256'>,
  officialCertSha256: string | null = OFFICIAL_SIGNING_CERT_SHA256,
): boolean {
  if (officialCertSha256 === null || manifest.signingCertSha256 === undefined) return false
  return manifest.signingCertSha256.toLowerCase() === officialCertSha256.toLowerCase()
}

export interface PublishableApkOptions {
  /** True under `pnpm dev`. The core has no build flags of its own, so the UI passes it in. */
  readonly isDevBuild: boolean
  readonly officialCertSha256?: string | null
}

/**
 * Fails closed outside development: a published page must never make a prototype APK (signed with a throwaway
 * key) the owner of somebody's phone, because that phone could then never take an official update in place.
 * The certificate is what the manifest declares; it is not read out of the APK itself.
 */
export function assertPublishableApk(manifest: ApkManifest, options: PublishableApkOptions): void {
  if (options.isDevBuild) return
  if (isOfficialBuild(manifest, options.officialCertSha256)) return
  throw new InstallerError(
    'apk_unofficial_build',
    `this page was built with an APK that is not the official signed build (signing: ${manifest.signing}); refusing to install it outside development`,
  )
}
