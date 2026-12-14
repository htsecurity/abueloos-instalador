import { useRef } from 'react'
import type { DeviceInfo, InstallMode } from '../../core/types'
import { issuesForMode } from '../../core/preflight'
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
  readonly onModeChange: (mode: InstallMode) => void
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
    <div className="flex flex-col gap-0.5 border-b-2 border-line py-3 last:border-b-0 split:flex-row split:items-baseline split:gap-6">
      <dt className="text-base text-ink-soft split:w-48 split:shrink-0">{label}</dt>
      <dd className={`min-w-0 text-xl font-bold wrap-anywhere ${mono ? 'font-mono font-semibold' : ''}`}>{value}</dd>
    </div>
  )
}

export function CheckScreen({
  state,
  device,
  onConfirmChange,
  onModeChange,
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
  const issues = issuesForMode(state.issues, state.mode)
  const preserve = state.mode === 'preserve'
  const updating = device.abueloosInstalled
  const managed = device.deviceOwnerPackage !== null
  const modes = t.modes
  const preserveRadio = useRef<HTMLInputElement>(null)
  const canKeep = blocked && !managed && !preserve &&
    !issuesForMode(state.issues, 'preserve').some(issue => issue.severity === 'block')
  const keepTitle = updating ? modes.update : modes.preserve
  const keepConfirm = managed ? modes.managedConfirm : updating ? modes.updateConfirm : modes.confirm
  function returnToPreserve() {
    onModeChange('preserve')
    preserveRadio.current?.focus({ preventScroll: true })
    preserveRadio.current?.scrollIntoView({ block: 'center' })
  }

  return (
    <div className="space-y-9">
      <ScreenHeading title={copy.title} lead={copy.lead} />

      <div className="space-y-3">
        <dl className="rounded-2xl border-2 border-ink bg-white px-5 py-2 sm:px-6">
          <Fact label={copy.fields.manufacturer} value={device.manufacturer} />
          <Fact label={copy.fields.model} value={device.model} />
          <Fact label={copy.fields.android} value={device.androidRelease} />
          <Fact label={copy.fields.serial} value={device.serial.length > 4 ? '•••• ' + device.serial.slice(-4) : '••••'} mono />
          {device.batteryPercent !== null && <Fact label={copy.fields.battery} value={`${device.batteryPercent} %`} />}
        </dl>
        <p className="max-w-[60ch] text-base text-ink-soft">{copy.compareHint}</p>
      </div>

      {!managed && (
        <fieldset className="min-w-0 space-y-3" disabled={rechecking || cleaning}>
          <legend className="text-2xl font-bold">{modes.title}</legend>
          {(['preserve', 'provision'] as const).map((mode) => (
            <label key={mode} className={`flex cursor-pointer items-start gap-3 compact:flex-col rounded-2xl border-2 p-4 hover:border-ink sm:gap-4 sm:p-5 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink ${mode === state.mode ? 'border-ink bg-signal-tint' : 'border-line bg-white'}`}>
              <input
                ref={mode === 'preserve' ? preserveRadio : undefined}
                type="radio"
                name="mode"
                value={mode}
                checked={mode === state.mode}
                aria-labelledby={`mode-${mode}-title`}
                aria-describedby={`mode-${mode}-detail`}
                onChange={() => onModeChange(mode)}
                className="mt-1 size-6 shrink-0 accent-ink"
              />
              <span className="min-w-0">
                <strong id={`mode-${mode}-title`} className="block text-xl">
                  {mode === 'preserve' ? keepTitle : modes.provision}
                </strong>
                <span id={`mode-${mode}-detail`} className="mt-1 block text-base text-ink-soft">
                  {mode === 'provision' ? modes.protectedBody : updating ? modes.updateBody : modes.simpleBody}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <section aria-labelledby="issues-title" className="space-y-4">
        <h2 id="issues-title" className="text-2xl font-bold">
          {copy.issuesTitle}
        </h2>
        {issues.length === 0 ? (
          <p className="flex items-start gap-2 font-semibold text-ok">
            <Icon name="check" className="mt-0.5 size-6" />
            {copy.noIssues}
          </p>
        ) : (
          <ul className="space-y-4">
            {issues.map((issue) => (
              <li key={issue.code}>
                <IssueCard issue={issue} protectionOnly={canKeep && issue.severity === 'block'} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {canKeep && (
        <div className="space-y-4">
          <p id="keep-hint" className="font-semibold">{modes.canKeep}</p>
          <Button onClick={returnToPreserve} disabled={rechecking || cleaning} aria-describedby="keep-hint">
            {updating ? modes.keepUpdate : modes.keepInstead}
          </Button>
        </div>
      )}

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
          {!canKeep && <p className="font-semibold">{copy.blockedHint}</p>}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button variant={canKeep || offerCleanup ? 'secondary' : 'primary'} onClick={onRecheck} disabled={rechecking || cleaning}>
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
            title={preserve ? keepConfirm : copy.confirm}
            emphasis="strong"
          />
          <p id="install-hint" className="text-base text-ink-soft">
            {state.ownershipConfirmed ? t.install.keepCable : copy.confirmHint}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button onClick={onInstall} disabled={!canInstall} aria-describedby="install-hint">
              {preserve ? (updating ? modes.updateButton : modes.installButton) : copy.install}
            </Button>
            <Button variant="quiet" onClick={onOtherPhone}>
              {copy.otherPhone}
            </Button>
          </div>
        </div>
      )}
      <p role="status" aria-atomic="true" className="sr-only">
        {rechecking ? copy.rechecking : canKeep ? modes.canKeep : blocked ? copy.blockedHint : canInstall ? t.install.keepCable : copy.confirmHint}
      </p>
    </div>
  )
}
