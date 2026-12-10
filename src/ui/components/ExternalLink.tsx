import type { ReactNode } from 'react'
import { useI18n } from '../../i18n/context'
import { Icon } from './Icon'

interface ExternalLinkProps {
  readonly href: string
  readonly children: ReactNode
  /** 'button' draws it as a secondary button; 'text' as an underlined link. */
  readonly appearance?: 'text' | 'button'
}

const APPEARANCE: Readonly<Record<'text' | 'button', string>> = {
  text: 'inline-flex min-h-11 items-center gap-1.5 rounded-md font-semibold underline decoration-2 underline-offset-4 hover:bg-signal-tint',
  button:
    'inline-flex min-h-14 w-full items-center justify-center gap-3 rounded-xl border-2 border-ink bg-white px-7 py-3 text-center text-lg leading-tight font-bold text-ink hover:bg-paper sm:w-auto',
}

/** Link to another site. Opens in a new tab so an install in progress is never interrupted. */
export function ExternalLink({ href, children, appearance = 'text' }: ExternalLinkProps) {
  const { t } = useI18n()
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={APPEARANCE[appearance]}>
      {children}
      <Icon name="external" className="size-5" />
      <span className="sr-only">{t.common.opensInNewTab}</span>
    </a>
  )
}
