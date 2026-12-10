import { InstallerError } from '../core/types'
import type { InstallerErrorCode } from '../core/types'

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Keeps an InstallerError as it is and wraps anything else under the given code. */
export function asInstallerError(error: unknown, code: InstallerErrorCode): InstallerError {
  return error instanceof InstallerError ? error : new InstallerError(code, errorMessage(error))
}

/** Rejects with `onTimeout()` if the promise has not settled after `ms`. The late result is ignored. */
export function withTimeout<T>(promise: Promise<T>, ms: number, onTimeout: () => InstallerError): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(onTimeout()), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error: unknown) => {
        clearTimeout(timer)
        reject(error instanceof Error ? error : new Error(String(error)))
      },
    )
  })
}
