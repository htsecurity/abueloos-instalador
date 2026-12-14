import { useI18n } from '../../i18n/context'
import type { Screen } from '../state'
import { LanguageSwitch } from './LanguageSwitch'
import { ProgressRail } from './ProgressRail'

interface SidePanelProps {
  readonly screen: Screen
}

/**
 * The ink panel: product name, the five-stage rail and the language switch.
 * A bar across the top on small screens; from lg, a full-height column whose content stays in view.
 */
export function SidePanel({ screen }: SidePanelProps) {
  const { t } = useI18n()
  return (
    <header className="on-ink bg-ink text-white">
      <div className="px-5 py-5 sm:px-10 wide:sticky wide:top-0 wide:flex wide:h-dvh wide:flex-col wide:overflow-y-auto wide:px-9 wide:py-12">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="flex items-center gap-2 leading-none sm:gap-3">
            <span aria-hidden="true" className="hidden size-10 items-center regular:flex justify-center rounded-xl border-2 border-white">
              <span className="size-3.5 rounded-full bg-signal" />
            </span>
            <span className="flex flex-col gap-1">
              <span translate="no" className="text-xl font-extrabold tracking-tight regular:text-2xl">{t.common.productName}</span>
              <span className="text-base text-rail-text">{t.common.productRole}</span>
            </span>
          </p>
          <div className="wide:hidden">
            <LanguageSwitch />
          </div>
        </div>
        <div className="mt-5 wide:mt-14">
          <ProgressRail screen={screen} />
        </div>
        <div className="hidden wide:mt-auto wide:block wide:pt-10">
          <LanguageSwitch />
        </div>
      </div>
    </header>
  )
}
