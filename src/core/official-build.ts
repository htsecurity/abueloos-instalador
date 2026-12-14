/**
 * SHA-256 of the official AbueloOS signing certificate, 64 hex characters. Null means no official key: a published page then refuses every APK. Set on 2026-12-10 (key CN=AbueloOS, O=htsecurity).
 * Kept in a file with no imports because vite.config.ts reads it too (to keep a prototype APK out of dist/).
 */
export const OFFICIAL_SIGNING_CERT_SHA256: string | null =
  '2e80802d95ea45b9985ecc2b4ab9c3b2186add6a564c912c14cda26e77a5401e'

/** Pin the exact bytes independently of the manifest fetched at runtime. */
export const OFFICIAL_APK = {
  versionName: '3.4.1',
  versionCode: 8,
  sha256: '205bffaa117df9d5296a11ced82d4af102d46fa777d364ac147e16f1fceaf86d',
  size: 6_941_924,
} as const
