import type { ButtonHTMLAttributes, ReactNode } from 'react'

type ButtonVariant = 'primary' | 'secondary' | 'quiet'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant
  readonly children: ReactNode
}

const BASE = 'inline-flex max-w-full w-full compact:flex-col compact:px-2 items-center justify-center gap-3 text-center text-lg leading-tight sm:w-auto'
const SOLID = 'min-h-14 rounded-xl border-2 px-7 py-3 font-bold'

/* The primary action is a physical key: signal fill, ink edge, and it sinks when pressed. */
const VARIANTS: Readonly<Record<ButtonVariant, string>> = {
  primary: `${SOLID} border-ink bg-signal text-ink shadow-[0_4px_0_0_var(--color-ink)] transition-transform hover:bg-signal-deep active:translate-y-[3px] active:shadow-[0_1px_0_0_var(--color-ink)] disabled:translate-y-0 disabled:border-line-strong disabled:bg-line disabled:text-ink-soft disabled:shadow-none`,
  secondary: `${SOLID} border-ink bg-white text-ink hover:bg-paper active:translate-y-px disabled:border-line-strong disabled:text-ink-mute`,
  quiet: 'min-h-12 rounded-lg px-3 py-2 font-semibold text-ink underline decoration-2 underline-offset-4 hover:bg-signal-tint',
}

export function Button({ variant = 'primary', type = 'button', className = '', children, ...rest }: ButtonProps) {
  return (
    <button type={type} className={`${BASE} ${VARIANTS[variant]} ${className}`} {...rest}>
      {children}
    </button>
  )
}
