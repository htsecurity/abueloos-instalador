/** The header is exactly `Device Owner:` (other lines such as `Device Owner Type: -1` must not match). */
const OWNER_HEADER = /^\s*Device Owner:\s*$/
const ADMIN_LINE = /^\s*admin=ComponentInfo\{([A-Za-z0-9_.]+)\//
const PACKAGE_LINE = /^\s*package=([A-Za-z0-9_.]+)\s*$/
/** The owner block is a handful of indented lines right under the header. */
const OWNER_BLOCK_MAX_LINES = 8

/**
 * Package name of the device owner in a `dumpsys device_policy` dump, or null when there is none.
 * Only the `Device Owner:` block counts: the package also shows up in other parts of the dump.
 */
export function parseDeviceOwner(dump: string): string | null {
  const lines = dump.split(/\r?\n/)
  const header = lines.findIndex((line) => OWNER_HEADER.test(line))
  if (header === -1) return null

  for (const line of lines.slice(header + 1, header + 1 + OWNER_BLOCK_MAX_LINES)) {
    if (line.trim() === '') break
    const match = ADMIN_LINE.exec(line) ?? PACKAGE_LINE.exec(line)
    if (match?.[1]) return match[1]
  }
  return null
}
