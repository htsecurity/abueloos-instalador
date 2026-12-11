import type { AndroidUser } from '../types'

/** Returned when `pm list users` could not be understood. Preflight treats it as "extra users" (fail closed). */
export const USER_COUNT_UNKNOWN = -1

/**
 * `UserInfo{0:Owner:c13} running` (pm list users) or `UserInfo{10:clone:1000} serialNo=10 …` (dumpsys user).
 * The name in the middle is localized (and "null" in dumpsys), the id is not.
 */
const USER_LINE = /UserInfo\{(\d+):([^:}]*):/
/**
 * `UserInfo{16:test5:440} serialNo=16 isPrimary=false <removing> <partial>`: dumpsys keeps a removed user listed
 * for a few seconds (5 s on the Android 14 emulator). dpm no longer counts it, so neither does the installer.
 */
const GOING_AWAY = /<(removing|partial)>/
/** `    Type: android.os.usertype.profile.CLONE`, only in `dumpsys user`, right under its UserInfo line. */
const TYPE_LINE = /^\s*Type:\s*android\.os\.usertype\.(\S+)/

function cleanName(raw: string): string | null {
  const name = raw.trim()
  return name === '' || name === 'null' ? null : name
}

/** Every Android user in a `pm list users` or `dumpsys user` dump, in order, once each. */
export function parseUsers(dump: string): AndroidUser[] {
  const users: AndroidUser[] = []
  /** True while reading the detail lines of a user that is being removed (its Type line must not go to another). */
  let skipping = false
  for (const line of dump.split(/\r?\n/)) {
    const user = USER_LINE.exec(line)
    if (user?.[1] !== undefined) {
      const id = Number(user[1])
      if (GOING_AWAY.test(line)) {
        skipping = true
        continue
      }
      skipping = false
      if (!users.some((known) => known.id === id)) users.push({ id, name: cleanName(user[2] ?? ''), type: null })
      continue
    }
    if (skipping) continue
    const type = TYPE_LINE.exec(line)?.[1]
    const last = users.at(-1)
    if (type !== undefined && last !== undefined && last.type === null) users[users.length - 1] = { ...last, type }
  }
  return users
}

/** Union by id. A name or type known in one list fills the gap in the other (pm names users, dumpsys types them). */
export function mergeUsers(...lists: readonly (readonly AndroidUser[])[]): AndroidUser[] {
  const merged = new Map<number, AndroidUser>()
  for (const user of lists.flat()) {
    const known = merged.get(user.id)
    merged.set(user.id, {
      id: user.id,
      name: known?.name ?? user.name,
      type: known?.type ?? user.type,
    })
  }
  return [...merged.values()].sort((a, b) => a.id - b.id)
}

/** Number of Android users (owner, guests, secondary users, work profiles) in a `pm list users` dump. */
export function parseUserCount(dump: string): number {
  const users = parseUsers(dump)
  return users.length === 0 ? USER_COUNT_UNKNOWN : users.length
}
