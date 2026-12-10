const PACKAGE_NAME = /^[A-Za-z0-9_.]+$/

/** Packages printed by `cmd role get-role-holders` (one line, separated by `;`). Anything else is dropped. */
export function parseRoleHolders(output: string): string[] {
  return output
    .split(/[;\s]+/)
    .map((holder) => holder.trim())
    .filter((holder) => PACKAGE_NAME.test(holder))
}

export function isRoleHolder(output: string, packageName: string): boolean {
  return parseRoleHolders(output).includes(packageName)
}
