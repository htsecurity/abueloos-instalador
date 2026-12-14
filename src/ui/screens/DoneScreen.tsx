import { STEP_ORDER } from '../../core/types'
import type { InstallReport } from '../../core/types'
import { useI18n } from '../../i18n/context'
import { Button } from '../components/Button'
import { Callout } from '../components/Callout'
import { CompatReportBlock } from '../components/CompatReportBlock'
import { ExternalLink } from '../components/ExternalLink'
import { Icon } from '../components/Icon'
import { ScreenHeading } from '../components/ScreenHeading'
import { LINKS } from '../links'
import type { WizardState } from '../state'

interface DoneScreenProps {
  readonly state: WizardState
  readonly report: InstallReport
  readonly isDemo: boolean
  /** True when nothing was installed anywhere (the demo client). An emulator install is real and is not simulated. */
  readonly simulated: boolean
  readonly onRepeat: () => void
  readonly onAnother: () => void
}

interface ListSectionProps {
  readonly id: string
  readonly title: string
  readonly items: readonly string[]
  readonly ordered?: boolean
  readonly note?: string
}

function ListSection({ id, title, items, ordered = false, note }: ListSectionProps) {
  const List = ordered ? 'ol' : 'ul'
  return (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} className="text-2xl font-bold">
        {title}
      </h2>
      <List className={`space-y-3 pl-6 marker:font-bold ${ordered ? 'list-decimal' : 'list-disc'}`}>
        {items.map((item) => (
          <li key={item} className="pl-1">
            {item}
          </li>
        ))}
      </List>
      {note !== undefined && <p className="text-base text-ink-soft">{note}</p>}
    </section>
  )
}

export function DoneScreen({ state, report, isDemo, simulated, onRepeat, onAnother }: DoneScreenProps) {
  const { t } = useI18n()
  const copy = t.done
  const warnSteps = STEP_ORDER.filter((stepId) => state.steps[stepId] === 'warn')

  if (report.mode === 'preserve') {
    const updated = state.device?.abueloosInstalled === true
    const owner = report.deviceOwnerConfirmed
    const modes = t.modes
    return (
      <div className="space-y-8">
        <ScreenHeading title={simulated ? copy.demoTitle : updated ? modes.updated : modes.installed}
          lead={simulated ? copy.demoLead : modes.finished} />
        <Callout tone={owner ? 'ok' : 'info'} title={owner ? modes.stillManaged : modes.standard}>
          <p>{owner ? modes.managedNext : modes.standardNext}</p>
        </Callout>
        {owner && !report.homeRoleConfirmed && <Callout tone="warn">{copy.homeNotConfirmed}</Callout>}
        {!owner && <ListSection id="next-title" title={modes.next} items={modes.instructions} ordered />}
        <p>{modes.disconnect}</p>
        <CompatReportBlock state={state} report={report} isDemo={isDemo} />
        <Button variant="secondary" onClick={onAnother}>{copy.another}</Button>
      </div>
    )
  }

  return (
    <div className="space-y-10">
      {simulated ? (
        // A simulated run must never read as "installed and owner of the phone".
        <ScreenHeading title={copy.demoTitle} lead={copy.demoLead} />
      ) : report.deviceOwnerConfirmed ? (
        <div className="space-y-6">
          <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-ok text-white">
            <Icon name="check" className="size-10" />
          </span>
          <ScreenHeading title={copy.title} lead={copy.lead} />
        </div>
      ) : (
        <>
          <ScreenHeading title={copy.title} />
          <Callout tone="danger" role="alert">
            <p className="font-semibold">{copy.ownerNotConfirmed}</p>
            <Button variant="secondary" onClick={onRepeat}>
              {copy.repeat}
            </Button>
          </Callout>
        </>
      )}

      {(!report.homeRoleConfirmed || warnSteps.length > 0) && (
        <Callout tone="warn">
          {!report.homeRoleConfirmed && <p>{copy.homeNotConfirmed}</p>}
          {warnSteps.length > 0 && (
            <>
              <p>{copy.warnStepsIntro}</p>
              <ul className="list-disc space-y-1 pl-5">
                {warnSteps.map((stepId) => (
                  <li key={stepId}>{t.install.steps[stepId]}</li>
                ))}
              </ul>
            </>
          )}
        </Callout>
      )}

      <ListSection id="before-title" title={copy.beforeTitle} items={copy.beforeItems} ordered note={copy.beforeNote} />
      <ListSection id="undo-title" title={copy.undoTitle} items={copy.undoItems} />

      <section aria-labelledby="family-title" className="space-y-4">
        <h2 id="family-title" className="text-2xl font-bold">
          {copy.familyTitle}
        </h2>
        <p className="max-w-[60ch]">{copy.familyBody}</p>
        <ExternalLink href={LINKS.manual}>{copy.familyLink}</ExternalLink>
      </section>

      <CompatReportBlock state={state} report={report} isDemo={isDemo} />

      <section className="space-y-5 border-t-2 border-line pt-8">
        <div className="space-y-2">
          <p>{copy.codeLine}</p>
          <ul className="flex flex-wrap gap-x-8 gap-y-2">
            <li>
              <ExternalLink href={LINKS.repo}>{copy.repoLink}</ExternalLink>
            </li>
            <li>
              <ExternalLink href={LINKS.freevibe}>{copy.freevibeLink}</ExternalLink>
            </li>
          </ul>
        </div>
        <Button variant="secondary" onClick={onAnother}>
          {copy.another}
        </Button>
      </section>
    </div>
  )
}
