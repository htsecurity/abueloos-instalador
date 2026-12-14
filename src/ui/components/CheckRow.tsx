import type { ReactNode } from 'react'
import { Icon } from './Icon'

interface CheckRowProps {
  readonly id: string
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
  readonly title: string
  readonly children?: ReactNode
  /** 'strong' is for the one confirmation that matters most on a screen. */
  readonly emphasis?: 'normal' | 'strong'
}

/** A big checkbox row: the native input does the work, the whole title is its label. */
export function CheckRow({ id, checked, onChange, title, children, emphasis = 'normal' }: CheckRowProps) {
  const border = checked || emphasis === 'strong' ? 'border-ink' : 'border-line'
  return (
    <div className={`rounded-2xl border-2 bg-white p-4 sm:p-6 ${border}`}>
      <label className="flex cursor-pointer gap-3 compact:flex-col sm:gap-5">
        <span className="relative size-11 shrink-0">
          <input
            id={id}
            name={id}
            type="checkbox"
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            aria-describedby={children === undefined ? undefined : `${id}-more`}
            className="peer size-11 cursor-pointer appearance-none rounded-xl border-2 border-ink bg-white checked:bg-ink"
          />
          <span className="pointer-events-none absolute inset-0 hidden items-center justify-center text-signal peer-checked:flex">
            <Icon name="check" className="size-8" />
          </span>
        </span>
        <span className="min-w-0 flex-1 self-center compact:self-stretch text-xl leading-snug font-bold">
          {title}
        </span>
      </label>
      {children !== undefined && (
        <div id={`${id}-more`} className="mt-3 space-y-2 sm:pl-16">
          {children}
        </div>
      )}
    </div>
  )
}
