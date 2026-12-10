import type { ReactNode } from 'react'

export const SCREEN_HEADING_ID = 'screen-heading'

interface ScreenHeadingProps {
  readonly title: string
  readonly lead?: ReactNode
}

/** The one h1 of a screen. It receives focus when the wizard moves, so keyboards and screen readers follow. */
export function ScreenHeading({ title, lead }: ScreenHeadingProps) {
  return (
    <header className="space-y-5">
      <h1
        id={SCREEN_HEADING_ID}
        tabIndex={-1}
        className="text-[clamp(2.1rem,1.35rem+3.4vw,3.4rem)] leading-[1.04] font-extrabold tracking-[-0.02em] text-balance outline-none"
      >
        {title}
      </h1>
      {lead !== undefined && <p className="max-w-[60ch] text-xl leading-normal text-ink-soft">{lead}</p>}
    </header>
  )
}
