import { useI18n } from '../../i18n/context'
import { Icon } from './Icon'

/**
 * Drawing of the question the phone shows, with the button to press lit in signal yellow.
 * Decorative: the same instruction is written next to it, so it is hidden from screen readers.
 */
export function PhonePrompt() {
  const { t } = useI18n()
  const copy = t.connect
  return (
    <div aria-hidden="true" className="w-64 shrink-0 rounded-[2.25rem] border-4 border-ink bg-ink-deep p-3 select-none">
      <div className="mx-auto mb-10 h-1.5 w-14 rounded-full bg-rail-line" />
      <div className="space-y-3 rounded-2xl bg-white p-4 text-base leading-snug">
        <p className="font-bold">{copy.phoneDialogTitle}</p>
        <p className="flex items-start gap-2 rounded-lg bg-signal-tint p-2 font-semibold">
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded bg-ink text-signal">
            <Icon name="check" className="size-4" />
          </span>
          {copy.phoneDialogAlways}
        </p>
        <div className="flex items-center justify-end gap-3 pt-1">
          <span className="text-ink-mute">{copy.phoneDialogDeny}</span>
          <span className="animate-nudge rounded-lg border-2 border-ink bg-signal px-3 py-1 font-bold">
            {copy.phoneDialogAllow}
          </span>
        </div>
      </div>
      <div className="mx-auto mt-10 h-1.5 w-20 rounded-full bg-rail-line" />
    </div>
  )
}
