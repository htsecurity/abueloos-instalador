import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import { OFFICIAL_SIGNING_CERT_SHA256 } from './src/core/official-build.ts'

/**
 * The published page loads nothing from other origins and runs no inline or generated code. GitHub Pages cannot
 * send headers, so the policy travels as a <meta> placed before everything else in <head>. Build only: the dev
 * server needs inline scripts (React refresh) and a WebSocket (hot reload, emulator bridge).
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

function contentSecurityPolicy(): Plugin {
  return {
    name: 'abueloos-content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ],
  }
}

/** The signing certificate the manifest declares, or null when it cannot be read. */
function declaredSigningCert(manifestPath: string): string | null {
  try {
    const manifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'))
    if (typeof manifest !== 'object' || manifest === null || !('signingCertSha256' in manifest)) return null
    return typeof manifest.signingCertSha256 === 'string' ? manifest.signingCertSha256 : null
  } catch {
    return null
  }
}

/**
 * Keeps a prototype APK (signed with a throwaway key) out of dist/, so it cannot be uploaded by accident: only
 * an APK whose manifest declares the pinned official certificate is shipped. The build stays green and the
 * manifest stays, so the published page can say why it installs nothing (apk_unofficial_build).
 */
function officialApkOnly(): Plugin {
  let outDir = 'dist'
  return {
    name: 'abueloos-official-apk-only',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const apkPath = join(outDir, 'apk', 'abueloos.apk')
      if (!existsSync(apkPath)) return
      const declared = declaredSigningCert(join(outDir, 'apk', 'abueloos.apk.json'))
      const official = OFFICIAL_SIGNING_CERT_SHA256
      if (official !== null && declared !== null && declared.toLowerCase() === official.toLowerCase()) return
      rmSync(apkPath)
      this.warn(
        'apk/abueloos.apk is not the official signed build, so it was removed from the build output. ' +
          'The published page will refuse to install until OFFICIAL_SIGNING_CERT_SHA256 and the manifest name the official certificate.',
      )
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Relative asset URLs so the build works under a GitHub Pages subpath.
  base: './',
  plugins: [react(), tailwindcss(), contentSecurityPolicy(), officialApkOnly()],
})
