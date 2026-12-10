/** Returned when `dumpsys account` could not be understood. Preflight treats it as "has accounts" (fail closed). */
export const ACCOUNT_COUNT_UNKNOWN = -1

const USER_SUMMARY = /^\s*Accounts:\s*(\d+)\s*$/
const ACCOUNT_ENTRY = /^\s*Account\s*\{/

/**
 * Counts the accounts of every Android user in a `dumpsys account` dump.
 *
 * Each user block starts with `User UserInfo{...}:` followed by `Accounts: N` and one `Account {name=..., type=...}`
 * line per account. The numbers of all users are added up. If a block lists more `Account {` lines than its summary
 * says (OEM variations), the larger number wins. A dump with no `Accounts: N` line at all is not trusted.
 */
export function parseAccountCount(dump: string): number {
  let total = 0
  let summaries = 0
  let declared = 0
  let listed = 0

  const closeBlock = (): void => {
    total += Math.max(declared, listed)
    declared = 0
    listed = 0
  }

  for (const line of dump.split(/\r?\n/)) {
    const summary = USER_SUMMARY.exec(line)
    if (summary) {
      closeBlock()
      summaries += 1
      declared = Number(summary[1])
    } else if (ACCOUNT_ENTRY.test(line)) {
      listed += 1
    }
  }
  closeBlock()

  return summaries === 0 ? ACCOUNT_COUNT_UNKNOWN : total
}
