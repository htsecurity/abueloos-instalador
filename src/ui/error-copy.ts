import type { Dictionary, ErrorCopy } from '../i18n/es'
import type { Failure } from './state'

/**
 * The explanation shown for a failure. Chosen by its code, and for a failed device-owner step also by its
 * reason, because the fix is different for each cause. Never built from the raw detail.
 */
export function errorCopyFor(t: Dictionary, failure: Pick<Failure, 'code' | 'reason'>): ErrorCopy {
  if (failure.code === 'device_owner_failed') return t.deviceOwnerReasons[failure.reason ?? 'other']
  return t.errors[failure.code]
}
