interface ProgressBarProps {
  /** 0-1. */
  readonly value: number
  readonly label: string
}

export function ProgressBar({ value, label }: ProgressBarProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-3 w-full overflow-hidden rounded-full border-2 border-ink bg-white"
    >
      <div className="h-full origin-left bg-signal transition-transform" style={{ transform: `scaleX(${percent / 100})` }} />
    </div>
  )
}
