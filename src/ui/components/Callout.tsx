import type { ReactNode } from 'react'
import { Icon } from './Icon'
import type { IconName } from './Icon'

export type CalloutTone = 'danger' | 'warn' | 'info' | 'ok'

interface CalloutProps {
  readonly tone: CalloutTone
  readonly title?: string
  /** Heading level of the title. Defaults to 2. */
  readonly level?: 2 | 3
  /** Small label above the title that names the tone in words (color is never the only signal). */
  readonly label?: string
  readonly role?: 'alert' | 'status'
  readonly children?: ReactNode
}

interface ToneStyle {
  readonly box: string
  readonly accent: string
  readonly icon: IconName
}

const TONES: Readonly<Record<CalloutTone, ToneStyle>> = {
  danger: { box: 'border-danger bg-danger-tint', accent: 'text-danger', icon: 'alert' },
  warn: { box: 'border-signal-deep bg-signal-tint', accent: 'text-ink', icon: 'alert' },
  info: { box: 'border-line-strong bg-white', accent: 'text-ink', icon: 'info' },
  ok: { box: 'border-ok bg-ok-tint', accent: 'text-ok', icon: 'check' },
}

/**
 * A boxed notice. With a title, the icon sits next to the title and the content runs below it
 * (full width on phones). Without a title, the icon sits next to the content.
 */
export function Callout({ tone, title, level = 2, label, role, children }: CalloutProps) {
  const style = TONES[tone]
  const Heading = level === 2 ? 'h2' : 'h3'
  const icon = (
    <span className={`mt-0.5 ${style.accent}`}>
      <Icon name={style.icon} className="size-7" />
    </span>
  )

  if (title === undefined) {
    return (
      <div role={role} className={`flex gap-3 rounded-2xl border-2 p-5 sm:gap-4 sm:p-6 ${style.box}`}>
        {icon}
        <div className="min-w-0 flex-1 space-y-3">{children}</div>
      </div>
    )
  }

  return (
    <div role={role} className={`rounded-2xl border-2 p-5 sm:p-6 ${style.box}`}>
      <div className="flex gap-3 sm:gap-4">
        {icon}
        <div className="min-w-0 flex-1">
          {label !== undefined && <p className={`text-base font-bold ${style.accent}`}>{label}</p>}
          <Heading className={`text-xl leading-snug font-bold ${style.accent}`}>{title}</Heading>
        </div>
      </div>
      {children !== undefined && <div className="mt-3 space-y-3 sm:pl-11">{children}</div>}
    </div>
  )
}
