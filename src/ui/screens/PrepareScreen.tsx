import { useI18n } from '../../i18n/context'
import { BrandSwitcher } from '../components/BrandSwitcher'
import { Button } from '../components/Button'
import { CheckRow } from '../components/CheckRow'
import { Icon } from '../components/Icon'
import { ScreenHeading } from '../components/ScreenHeading'
import { allPrepareStepsTicked, PREPARE_STEPS } from '../state'
import type { PhoneBrand, PrepareStepId, WizardState } from '../state'

interface PrepareScreenProps {
  readonly state: WizardState
  readonly onSelectBrand: (brand: PhoneBrand) => void
  readonly onToggleStep: (stepId: PrepareStepId) => void
  readonly onContinue: () => void
  readonly onBack: () => void
}

export function PrepareScreen({ state, onSelectBrand, onToggleStep, onContinue, onBack }: PrepareScreenProps) {
  const { t } = useI18n()
  const copy = t.prepare
  const ready = allPrepareStepsTicked(state)
  const total = PREPARE_STEPS.length

  return (
    <div className="space-y-9">
      <ScreenHeading title={copy.title} lead={copy.lead} />

      <div className="space-y-3">
        <BrandSwitcher brand={state.brand} onSelect={onSelectBrand} />
        <p className="max-w-[60ch] text-base text-ink-soft">{copy.hintNote}</p>
      </div>

      <ol className="space-y-4">
        {PREPARE_STEPS.map((stepId, index) => {
          const step = copy.steps[stepId]
          return (
            <li key={stepId}>
              <CheckRow
                id={`prepare-${stepId}`}
                checked={state.tickedSteps.includes(stepId)}
                onChange={() => onToggleStep(stepId)}
                title={`${index + 1}. ${step.title}`}
              >
                <p>{step.body}</p>
                <p className="flex items-start gap-2 text-base text-ink-soft">
                  <Icon name="pin" className="mt-0.5 size-5" />
                  <span>
                    <strong className="font-bold text-ink">{copy.hintLabel}</strong> {step.hints[state.brand]}
                  </span>
                </p>
              </CheckRow>
            </li>
          )
        })}
      </ol>

      <div className="space-y-4">
        <p role="status" className="font-semibold">
          {copy.progress(state.tickedSteps.length, total)}
          {!ready && <span className="font-normal text-ink-soft"> {copy.continueHint}</span>}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button onClick={onContinue} disabled={!ready}>
            {copy.continue}
          </Button>
          <Button variant="quiet" onClick={onBack}>
            <Icon name="back" className="size-5" />
            {copy.back}
          </Button>
        </div>
      </div>
    </div>
  )
}
