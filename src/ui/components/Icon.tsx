import type { ReactNode } from 'react'

export type IconName =
  | 'check'
  | 'alert'
  | 'cross'
  | 'info'
  | 'cable'
  | 'phone'
  | 'browser'
  | 'chevron'
  | 'copy'
  | 'external'
  | 'back'
  | 'circle'
  | 'pin'

interface IconProps {
  readonly name: IconName
  readonly className?: string
}

const PATHS: Readonly<Record<IconName, ReactNode>> = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  alert: (
    <>
      <path d="M12 3.5 2.5 20h19L12 3.5z" />
      <path d="M12 10v4.5M12 17.2v.1" />
    </>
  ),
  cross: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.6v.1" />
    </>
  ),
  cable: (
    <>
      <path d="M9 2.5h6V7H9z" />
      <path d="M7 7h10v4.5a5 5 0 0 1-10 0V7z" />
      <path d="M12 16.5v5" />
    </>
  ),
  phone: (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18h3" />
    </>
  ),
  browser: (
    <>
      <rect x="2.5" y="4" width="19" height="16" rx="2.5" />
      <path d="M2.5 9h19M6 6.6v.1M9 6.6v.1" />
    </>
  ),
  chevron: <path d="M6 9l6 6 6-6" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2" />
      <path d="M15.5 5.5v-1a1 1 0 0 0-1-1h-10a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1" />
    </>
  ),
  external: (
    <>
      <path d="M14 4.5h5.5V10M19.5 4.5 11 13" />
      <path d="M9.5 6.5h-4v12h12v-4" />
    </>
  ),
  back: <path d="M10.5 6l-6 6 6 6M4.5 12h15" />,
  circle: <circle cx="12" cy="12" r="8.5" />,
  pin: (
    <>
      <path d="M12 21.5s6.5-6 6.5-11a6.5 6.5 0 0 0-13 0c0 5 6.5 11 6.5 11z" />
      <circle cx="12" cy="10.5" r="2.2" />
    </>
  ),
}

/** Decorative line icon. Meaning always comes from the text next to it. */
export function Icon({ name, className = 'size-6' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
    >
      {PATHS[name]}
    </svg>
  )
}

interface SpinnerProps {
  readonly className?: string
}

export function Spinner({ className = 'size-6' }: SpinnerProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" className={`shrink-0 animate-spin ${className}`}>
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2.6" opacity="0.25" />
      <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}
