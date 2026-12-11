import type { DeviceInfo } from '../../core/types'
import { useI18n } from '../../i18n/context'
import { Button } from '../components/Button'
import { CheckRow } from '../components/CheckRow'
import { ExtraUsersPanel } from '../components/ExtraUsersPanel'
import { Icon, Spinner } from '../components/Icon'
import { IssueCard } from '../components/IssueCard'
import { ScreenHeading } from '../components/ScreenHeading'
import { canRemoveExtraUsers, hasBlockingIssue, isConnecting } from '../state'
import type { WizardState } from '../state'

interface CheckScreenProps {
  readonly state: WizardState
  readonly device: DeviceInfo
  readonly onConfirmChange: (confirmed: boolean) => void
  readonly onInstall: () => void
  readonly onRecheck: () => void
  readonly onOtherPhone: () => void
  readonly onRemoveExtraUsers: () => void
}

interface FactProps {
  readonly label: string
  readonly value: string
  readonly mono?: boolean
}

function Fact({ label, value, mono = false }: FactProps) {
  return (
    <div className="flex flex-col gap-0.5 border-b-2 border-line py-3 last:border-b-0 sm:flex-row sm:items-baseline sm:gap-6">
      <dt className="text-base text-ink-soft sm:w-48 sm:shrink-0">{label}</dt>
      <dd className={`text-xl font-bold break-words ${mono ? 'font-mono font-semibold' : ''}`}>{value}</dd>
    </div>
  )
}

export function CheckScreen({
  state,
  device,
  onConfirmChange,
  onInstall,
  onRecheck,
  onOtherPhone,
  onRemoveExtraUsers,
}: CheckScreenProps) {
  const { t } = useI18n()
  const copy = t.check
  const blocked = hasBlockingIssue(state)
  const rechecking = isConnecting(state)
  const canInstall = state.ownershipConfirmed && !blocked && !rechecking
  const cleaning = state.cleanupPhase === 'running'
  const offerCleanup = canRemoveExtraUsers(state) || cleaning

  return (
    <div className="space-y-9">
      <ScreenHeading title={copy.title} lead={copy.lead} />

      <div className="space-y-3">
        <dl className="rounded-2xl border-2 border-ink bg-white px-5 py-2 sm:px-6">
          <Fact label={copy.fields.manufacturer} value={device.manufacturer} />
          <Fact label={copy.fields.model} value={device.model} />
          <Fact label={copy.fields.android} value={device.androidRelease} />
          <Fact label={copy.fields.serial} value={device.serial} mono />
          {device.batteryPercent !== null && <Fact label={copy.fields.battery} value={`${device.batteryPercent} %`} />}
        </dl>
        <p className="max-w-[60ch] text-base text-ink-soft">{copy.compareHint}</p>
      </div>

      <section aria-labelledby="issues-title" className="space-y-4">
        <h2 id="issues-title" className="text-2xl font-bold">
          {copy.issuesTitle}
        </h2>
        {state.issues.length === 0 ? (
          <p className="flex items-start gap-2 font-semibold text-ok">
            <Icon name="check" className="mt-0.5 size-6" />
            {copy.noIssues}
          </p>
        ) : (
          <ul className="space-y-4">
            {state.issues.map((issue) => (
              <li key={issue.code}>
                <IssueCard issue={issue} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {offerCleanup && (
        <ExtraUsersPanel
          users={device.extraUsers}
          result={state.cleanupResult}
          busy={cleaning}
          disabled={rechecking}
          onRemove={onRemoveExtraUsers}
        />
      )}
      {!offerCleanup && state.cleanupResult !== null && state.cleanupResult.removed.length > 0 && !blocked && (
        <p className="flex items-start gap-2 font-semibold text-ok">
          <Icon name="check" className="mt-0.5 size-6" />
          {t.extraUsers.removed(state.cleanupResult.removed.length)}
        </p>
      )}

      {blocked ? (
        <div className="space-y-4">
          <p className="font-semibold">{copy.blockedHint}</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button variant={offerCleanup ? 'secondary' : 'primary'} onClick={onRecheck} disabled={rechecking || cleaning}>
              {rechecking && <Spinner />}
              {rechecking ? copy.rechecking : copy.recheck}
            </Button>
            <Button variant="quiet" onClick={onOtherPhone} disabled={rechecking || cleaning}>
              {copy.otherPhone}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <CheckRow
            id="confirm-ownership"
            checked={state.ownershipConfirmed}
            onChange={onConfirmChange}
            title={copy.confirm}
            emphasis="strong"
          />
          <p id="install-hint" className="text-base text-ink-soft">
            {state.ownershipConfirmed ? t.install.keepCable : copy.confirmHint}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button onClick={onInstall} disabled={!canInstall} aria-describedby="install-hint">
              {copy.install}
            </Button>
            <Button variant="quiet" onClick={onOtherPhone}>
              {copy.otherPhone}
            </Button>
          </div>
        </div>
      )}
      <p role="status" className="sr-only">
        {rechecking ? copy.rechecking : ''}
      </p>
    </div>
  )
}
