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
      <div className="px-5 py-5 sm:px-10 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:px-9 lg:py-12">
        <div className="flex items-center justify-between gap-4">
          <p className="flex items-center gap-3 leading-none">
            <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl border-2 border-white">
              <span className="size-3.5 rounded-full bg-signal" />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-2xl font-extrabold tracking-tight">{t.common.productName}</span>
              <span className="text-base text-rail-text">{t.common.productRole}</span>
            </span>
          </p>
          <div className="lg:hidden">
            <LanguageSwitch />
          </div>
        </div>
        <div className="mt-5 lg:mt-14">
          <ProgressRail screen={screen} />
        </div>
        <div className="hidden lg:mt-auto lg:block lg:pt-10">
          <LanguageSwitch />
        </div>
      </div>
    </header>
  )
}
