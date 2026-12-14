import { useState } from 'react'
import type { AndroidUser, UserCleanupResult } from '../../core/types'
import type { Dictionary } from '../../i18n/es'
import { useI18n } from '../../i18n/context'
import { Button } from './Button'
import { Callout } from './Callout'
import { Spinner } from './Icon'

interface ExtraUsersPanelProps {
  /** Extra users the phone lists. Empty when dpm refused but no list shows them (the hidden user is searched). */
  readonly users: readonly AndroidUser[]
  readonly result: UserCleanupResult | null
  readonly busy: boolean
  readonly disabled?: boolean
  readonly onRemove: () => void
}

type UserTypeKey = keyof Dictionary['extraUsers']['types']

function typeKey(type: string | null): UserTypeKey {
  const kind = type?.split('.').at(-1)
  return kind === 'CLONE' || kind === 'MANAGED' || kind === 'PRIVATE' || kind === 'GUEST' || kind === 'SECONDARY'
    ? kind
    : 'other'
}

/** "Perfil de trabajo («Trabajo»)": what the user is, then the name the phone gives it, if any. */
function describeUser(t: Dictionary, user: AndroidUser): string {
  const label = t.extraUsers.types[typeKey(user.type)]
  return user.name === null ? label : t.extraUsers.named(label, user.name)
}

function ResultNote({ result }: { readonly result: UserCleanupResult }) {
  const { t } = useI18n()
  const copy = t.extraUsers
  if (result.remaining.length > 0) {
    const names = result.remaining.map((user) => describeUser(t, user)).join(', ')
    return (
      <Callout tone="danger" role="alert">
        <p>{copy.remaining(names)}</p>
      </Callout>
    )
  }
  if (result.removed.length === 0) {
    return (
      <Callout tone="warn" role="status">
        <p>{copy.hiddenNotFound}</p>
      </Callout>
    )
  }
  return (
    <Callout tone="ok" role="status">
      <p>{copy.removed(result.removed.length)}</p>
    </Callout>
  )
}

/**
 * Offers to remove the users that stop AbueloOS from becoming the device owner, so the phone does not need a factory
 * reset. Says plainly what gets deleted before the button that deletes it.
 */
export function ExtraUsersPanel({ users, result, busy, disabled = false, onRemove }: ExtraUsersPanelProps) {
  const { t } = useI18n()
  const copy = t.extraUsers
  const hidden = users.length === 0
  const [confirmed, setConfirmed] = useState(false)

  return (
    <section aria-labelledby="extra-users-title" className="space-y-4 rounded-2xl border-2 border-danger bg-white px-5 py-5 sm:px-6">
      <h2 id="extra-users-title" className="text-2xl font-bold">
        {copy.title}
      </h2>
      {hidden ? (
        <p>{copy.hiddenLead}</p>
      ) : (
        <>
          <p>{copy.listedLead}</p>
          <ul className="list-disc space-y-1 pl-6 font-semibold">
            {users.map((user) => (
              <li key={user.id}>{describeUser(t, user)}</li>
            ))}
          </ul>
        </>
      )}
      <p id="extra-users-warning" className="rounded-xl bg-danger-tint p-3 font-semibold text-danger">
        {copy.warning}
      </p>
      <label className="flex items-start gap-3 font-semibold text-danger">
        <input type="checkbox" name="confirm-removal" aria-describedby="extra-users-warning" className="mt-1 size-6 shrink-0" disabled={busy || disabled}
          checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
        {copy.confirmRemoval}
      </label>
      <Button
        variant="secondary"
        onClick={() => { setConfirmed(false); onRemove() }}
        disabled={busy || disabled || !confirmed}
        aria-describedby="extra-users-warning"
      >
        {busy && <Spinner />}
        {busy ? copy.removing : hidden ? copy.removeHidden : copy.remove}
      </Button>
      {result !== null && !busy && <ResultNote result={result} />}
      <p role="status" className="sr-only">
        {busy ? copy.removing : ''}
      </p>
    </section>
  )
}
