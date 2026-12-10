import type { ReactNode } from 'react'
import { Icon } from './Icon'

interface DisclosureProps {
  readonly summary: string
  readonly children: ReactNode
  readonly defaultOpen?: boolean
}

/** Collapsed extra information, built on the native <details> so it works with any keyboard. */
export function Disclosure({ summary, children, defaultOpen = false }: DisclosureProps) {
  return (
    <details open={defaultOpen} className="group rounded-2xl border-2 border-line bg-white open:border-line-strong">
      <summary className="flex min-h-14 items-center justify-between gap-4 rounded-2xl px-5 py-3 text-lg font-bold">
        {summary}
        <Icon name="chevron" className="size-6 group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-5 pb-5">{children}</div>
    </details>
  )
}
