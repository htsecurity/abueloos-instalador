import { useEffect, useState } from 'react'
import { Icon } from './Icon'

interface CopyButtonProps {
  /** Read when the button is pressed, so it always copies the latest text. */
  readonly getText: () => string
  readonly label: string
  readonly copiedLabel: string
  readonly failedLabel: string
}

type CopyState = 'idle' | 'copied' | 'failed'

const FEEDBACK_MS = 2500

export function CopyButton({ getText, label, copiedLabel, failedLabel }: CopyButtonProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle')

  useEffect(() => {
    if (copyState !== 'copied') return undefined
    const timer = window.setTimeout(() => setCopyState('idle'), FEEDBACK_MS)
    return () => window.clearTimeout(timer)
  }, [copyState])

  const copy = (): void => {
    navigator.clipboard.writeText(getText()).then(
      () => setCopyState('copied'),
      () => setCopyState('failed'),
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button
        type="button"
        onClick={copy}
        className="inline-flex min-h-12 items-center gap-2 rounded-lg border-2 border-ink bg-white px-4 font-bold text-ink hover:bg-paper"
      >
        <Icon name={copyState === 'copied' ? 'check' : 'copy'} className="size-5" />
        {copyState === 'copied' ? copiedLabel : label}
      </button>
      <p role="status" className="text-base text-ink-soft">
        {copyState === 'failed' ? failedLabel : ''}
      </p>
    </div>
  )
}
