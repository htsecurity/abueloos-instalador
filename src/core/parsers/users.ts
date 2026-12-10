/** Returned when `pm list users` could not be understood. Preflight treats it as "extra users" (fail closed). */
export const USER_COUNT_UNKNOWN = -1

/** `UserInfo{0:Owner:c13} running`: the name in the middle is localized, the id is not. */
const USER_LINE = /UserInfo\{(\d+):/g

/** Number of Android users (owner, guests, secondary users, work profiles) in a `pm list users` dump. */
export function parseUserCount(dump: string): number {
  const ids = new Set<string>()
  for (const match of dump.matchAll(USER_LINE)) {
    if (match[1] !== undefined) ids.add(match[1])
  }
  return ids.size === 0 ? USER_COUNT_UNKNOWN : ids.size
}
