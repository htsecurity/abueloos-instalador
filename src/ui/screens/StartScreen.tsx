import { useI18n } from '../../i18n/context'
import { Button } from '../components/Button'
import { Callout } from '../components/Callout'
import { CopyButton } from '../components/CopyButton'
import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { ScreenHeading } from '../components/ScreenHeading'

interface StartScreenProps {
  readonly browserSupported: boolean
  readonly onStart: () => void
}

const NEED_ICONS: readonly IconName[] = ['cable', 'phone', 'browser']

export function StartScreen({ browserSupported, onStart }: StartScreenProps) {
  const { t } = useI18n()
  const copy = t.start

  return (
    <div className="space-y-10">
      <div className="space-y-5">
        <p className="inline-block max-w-full wrap-anywhere rounded-md border-2 border-ink px-2.5 py-0.5 text-base font-bold">{copy.tag}</p>
        <ScreenHeading title={copy.title} lead={copy.lead} />
        <p className="max-w-[60ch] text-base text-ink-soft">{copy.trialNote}</p>
      </div>

      <Callout tone="ok" title={copy.warningTitle}>
        <ul className="list-disc space-y-2 pl-5 marker:text-ok">
          {copy.warningItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Callout>

      <section aria-labelledby="need-title" className="space-y-4">
        <h2 id="need-title" className="text-2xl font-bold">
          {copy.needTitle}
        </h2>
        <ul className="space-y-3">
          {copy.needItems.map((item, index) => (
            <li key={item} className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-ink text-signal">
                <Icon name={NEED_ICONS[index] ?? 'check'} />
              </span>
              <span className="pt-2">{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {browserSupported ? (
        <div className="space-y-4">
          <p className="flex items-center gap-2 font-semibold text-ok">
            <Icon name="check" className="size-5" />
            {copy.browserOk}
          </p>
          <Button onClick={onStart}>{copy.begin}</Button>
        </div>
      ) : (
        <div className="space-y-5">
          <Callout tone="warn" title={copy.browserBadTitle} role="status">
            <p>{copy.browserBadBody}</p>
            <p className="font-semibold">{copy.browserBadNext}</p>
            <CopyButton
              getText={() => window.location.href}
              label={copy.copyAddress}
              copiedLabel={copy.addressCopied}
              failedLabel={copy.copyFailed}
            />
          </Callout>
          <Button variant="secondary" onClick={onStart}>
            {copy.seePreparation}
          </Button>
        </div>
      )}
    </div>
  )
}
