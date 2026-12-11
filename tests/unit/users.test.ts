import { describe, expect, test } from 'vitest'
import { inspectDevice, removeExtraUsers } from '../../src/core'
import { mergeUsers, parseUsers } from '../../src/core/parsers'
import { removeUserCommand } from '../../src/core/commands'
import { fakePhone } from '../support/fake-session'
import type { Reply } from '../support/fake-session'
import { fixture } from '../support/fixtures'

const noSleep = (): Promise<void> => Promise.resolve()
const PM_ONLY_OWNER = fixture('pm-list-users.fresh.txt')
const PM_TWO_EXTRA = fixture('pm-list-users.clone-and-second.txt')
const DUMPSYS_TWO_EXTRA = fixture('dumpsys-user.clone-and-second.txt')
const DUMPSYS_ONLY_OWNER = '  UserInfo{0:null:4c13} serialNo=0 isPrimary=true\n    Type: android.os.usertype.full.SYSTEM\n'

describe('parseUsers', () => {
  test('pm list users: ids and names, no types', () => {
    expect(parseUsers(PM_TWO_EXTRA)).toEqual([
      { id: 0, name: 'Owner', type: null },
      { id: 10, name: 'clone', type: null },
      { id: 11, name: 'test', type: null },
    ])
  })

  test('dumpsys user: each user with its type ("null" name becomes null)', () => {
    expect(parseUsers(DUMPSYS_TWO_EXTRA)).toEqual([
      { id: 0, name: null, type: 'full.SYSTEM' },
      { id: 10, name: 'clone', type: 'profile.CLONE' },
      { id: 11, name: 'test', type: 'full.SECONDARY' },
    ])
  })

  test('a user Android is still removing is not counted (dpm does not count it either)', () => {
    expect(parseUsers(fixture('dumpsys-user.removing.txt'))).toEqual([{ id: 0, name: null, type: 'full.SYSTEM' }])
  })

  test('nothing understandable: empty', () => {
    expect(parseUsers('Error: something')).toEqual([])
  })
})

describe('mergeUsers', () => {
  test('a user only dumpsys shows (hidden from pm list users) is kept, names and types are combined', () => {
    const merged = mergeUsers(parseUsers(PM_ONLY_OWNER), parseUsers(DUMPSYS_TWO_EXTRA))
    expect(merged).toEqual([
      { id: 0, name: 'Owner', type: 'full.SYSTEM' },
      { id: 10, name: 'clone', type: 'profile.CLONE' },
      { id: 11, name: 'test', type: 'full.SECONDARY' },
    ])
  })
})

describe('inspectDevice', () => {
  test('counts a user that only dumpsys user lists (Realme case of issue #10)', async () => {
    const { session } = fakePhone({ replies: { 'dumpsys user': { stdout: DUMPSYS_TWO_EXTRA } } })
    const info = await inspectDevice(session)
    expect(info.userCount).toBe(3)
    expect(info.extraUsers.map((user) => user.id)).toEqual([10, 11])
  })

  test('a plain phone still has one user and no extras', async () => {
    const { session } = fakePhone({ replies: { 'dumpsys user': { stdout: DUMPSYS_ONLY_OWNER } } })
    const info = await inspectDevice(session)
    expect(info.userCount).toBe(1)
    expect(info.extraUsers).toEqual([])
  })
})

describe('removeUserCommand', () => {
  test('only positive whole numbers, never the main user', () => {
    expect(removeUserCommand(999)).toBe('pm remove-user 999')
    expect(() => removeUserCommand(0)).toThrow()
    expect(() => removeUserCommand(-1)).toThrow()
    expect(() => removeUserCommand(1.5)).toThrow()
    expect(() => removeUserCommand(Number.NaN)).toThrow()
  })
})

/** A phone whose users disappear when pm remove-user succeeds, like the emulator did. */
function phoneWithUsers(ids: readonly number[], options: { refuse?: readonly number[]; hiddenIds?: readonly number[] } = {}) {
  let present = new Set(ids)
  const hidden = new Set(options.hiddenIds ?? [])
  const dump = (): string =>
    [...present]
      .filter((id) => !hidden.has(id))
      .map((id) => `  UserInfo{${id.toString()}:u${id.toString()}:0}\n    Type: android.os.usertype.${id === 0 ? 'full.SYSTEM' : 'profile.CLONE'}`)
      .join('\n')
  const replies: Record<string, Reply> = {
    'pm list users': () => ({ stdout: `Users:\n${dump()}` }),
    'dumpsys user': () => ({ stdout: dump() }),
  }
  for (const id of [...ids, 999]) {
    replies[`pm remove-user ${id.toString()}`] = () => {
      if (!present.has(id) || options.refuse?.includes(id)) {
        return { exitCode: 1, stdout: fixture('pm-remove-user.missing.txt').replace('999', id.toString()) }
      }
      present = new Set([...present].filter((other) => other !== id))
      return { stdout: fixture('pm-remove-user.success.txt') }
    }
  }
  return fakePhone({ replies })
}

describe('removeExtraUsers', () => {
  test('removes every listed extra user and never touches user 0', async () => {
    const phone = phoneWithUsers([0, 10, 11])
    const result = await removeExtraUsers(phone.session, { sleep: noSleep })
    expect(result.removed.map((user) => user.id)).toEqual([10, 11])
    expect(result.remaining).toEqual([])
    expect(result.probedHidden).toBe(false)
    expect(phone.commands.filter((command) => command.startsWith('pm remove-user'))).toEqual(['pm remove-user 10', 'pm remove-user 11'])
    expect(result.logLines).toHaveLength(2)
  })

  test('a user the phone refuses to remove is reported as remaining', async () => {
    const phone = phoneWithUsers([0, 10, 11], { refuse: [11] })
    const result = await removeExtraUsers(phone.session, { sleep: noSleep })
    expect(result.removed.map((user) => user.id)).toEqual([10])
    expect(result.remaining.map((user) => user.id)).toEqual([11])
  })

  test('nothing listed: tries the hidden clone-apps user 999 once', async () => {
    const phone = phoneWithUsers([0, 999], { hiddenIds: [999] })
    const result = await removeExtraUsers(phone.session, { sleep: noSleep })
    expect(result.probedHidden).toBe(true)
    expect(result.removed.map((user) => user.id)).toEqual([999])
    expect(result.remaining).toEqual([])
  })

  test('nothing listed and no user 999: nothing removed, nothing remaining', async () => {
    const phone = phoneWithUsers([0])
    const result = await removeExtraUsers(phone.session, { sleep: noSleep })
    expect(result.probedHidden).toBe(true)
    expect(result.removed).toEqual([])
    expect(result.remaining).toEqual([])
  })
})
