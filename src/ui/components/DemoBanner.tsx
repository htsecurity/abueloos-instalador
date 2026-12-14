import { useI18n } from '../../i18n/context'
import { Icon } from './Icon'

/** Always shown when the demo client is active, so a simulation is never mistaken for a real install. */
interface DemoBannerProps {
  /** 'emulator': the real installer is driving an Android emulator instead of a phone on a cable. */
  readonly kind?: 'demo' | 'emulator'
}

export function DemoBanner({ kind = 'demo' }: DemoBannerProps) {
  const { t } = useI18n()
  const copy = kind === 'emulator' ? t.emulator : t.demo
  // The demo banner stays on screen while the page scrolls: it is the one thing that tells a simulation from an install.
  const position = kind === 'demo' ? 'demo-banner sticky compact:static top-0 z-10' : ''
  return (
    <div
      role="note"
      className={`flex flex-wrap items-center gap-x-6 gap-y-1 border-b-2 border-ink bg-signal px-5 py-2 text-ink sm:px-10 sm:py-3 wide:px-16 ${position}`}
    >
      <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
        <Icon name="info" className="mt-0.5 size-6" />
        <p className="text-base leading-snug">
          <strong className="font-extrabold">{copy.banner}.</strong>{' '}
          <span className={kind === 'demo' ? 'sr-only sm:not-sr-only' : undefined}>{copy.detail}</span>
        </p>
      </div>
      {kind === 'demo' && (
        // The same page without ?demo: the only way out of the simulation that does not need editing the address.
        <a
          href={window.location.pathname}
          className="inline-flex min-h-11 items-center rounded-md font-bold underline decoration-2 underline-offset-4 hover:bg-signal-deep"
        >
          {t.demo.exit}
        </a>
      )}
    </div>
  )
}
