import { HIDDEN_CLONE_USER_ID, MAIN_USER_ID, removeUserCommand } from './commands'
import { listUsers } from './inspect'
import { formatLogLine } from './step-tracker'
import type { AndroidUser, DeviceSession, UserCleanupResult } from './types'

export interface UserCleanupOptions {
  readonly sleep?: (ms: number) => Promise<void>
}

/** Android removes a user in the background: look again this many times before calling it stuck. */
const REMOVAL_POLL_ATTEMPTS = 5
const REMOVAL_POLL_DELAY_MS = 1000

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const isExtra = (user: AndroidUser): boolean => user.id !== MAIN_USER_ID

function probeUser(): AndroidUser {
  return { id: HIDDEN_CLONE_USER_ID, name: null, type: null }
}

async function waitUntilGone(
  session: DeviceSession,
  targets: readonly AndroidUser[],
  sleep: (ms: number) => Promise<void>,
): Promise<AndroidUser[]> {
  let left = targets.map((target) => target.id)
  for (let attempt = 1; attempt <= REMOVAL_POLL_ATTEMPTS; attempt += 1) {
    const ids = new Set((await listUsers(session)).map((user) => user.id))
    left = left.filter((id) => ids.has(id))
    if (left.length === 0 || attempt === REMOVAL_POLL_ATTEMPTS) break
    await sleep(REMOVAL_POLL_DELAY_MS)
  }
  return (await listUsers(session)).filter(isExtra)
}

/**
 * Removes every user except the main one, so that `dpm set-device-owner` stops answering "several users". This
 * deletes what is inside those users (a cloned WhatsApp, a work profile): only call it after the person said yes.
 *
 * When the phone lists no extra user, the clone-apps user (999) that some makers hide is tried once: if it is not
 * there, `pm remove-user` only answers "couldn't remove" and nothing changes.
 */
export async function removeExtraUsers(session: DeviceSession, options: UserCleanupOptions = {}): Promise<UserCleanupResult> {
  const sleep = options.sleep ?? defaultSleep
  const logLines: string[] = []
  const listed = (await listUsers(session)).filter(isExtra)
  const probedHidden = listed.length === 0
  const targets = probedHidden ? [probeUser()] : listed
  const accepted: AndroidUser[] = []

  for (const target of targets) {
    const command = removeUserCommand(target.id)
    const result = await session.shell(command)
    logLines.push(formatLogLine(command, result))
    if (result.exitCode === 0 && /Success/i.test(result.stdout)) accepted.push(target)
  }

  const remaining = accepted.length === 0 ? listed : await waitUntilGone(session, accepted, sleep)
  const remainingIds = new Set(remaining.map((user) => user.id))
  const removed = accepted.filter((user) => !remainingIds.has(user.id))
  return { removed, remaining, probedHidden, logLines }
}
