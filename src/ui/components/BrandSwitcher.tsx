import { useI18n } from '../../i18n/context'
import { PHONE_BRANDS } from '../state'
import type { PhoneBrand } from '../state'

interface BrandSwitcherProps {
  readonly brand: PhoneBrand
  readonly onSelect: (brand: PhoneBrand) => void
}

/** Native radio group drawn as a compact segmented control. Arrow keys move between brands. */
export function BrandSwitcher({ brand, onSelect }: BrandSwitcherProps) {
  const { t } = useI18n()
  return (
    <fieldset>
      <legend className="mb-3 text-lg font-bold">{t.prepare.brandLabel}</legend>
      <div className="grid grid-cols-2 gap-2 compact:grid-cols-1 sm:flex sm:flex-wrap">
        {PHONE_BRANDS.map((option) => (
          <label
            key={option}
            className="flex min-h-12 items-center justify-center rounded-xl border-2 border-line-strong bg-white px-4 py-2 text-center text-base leading-tight font-semibold has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink"
          >
            <input
              type="radio"
              name="phone-brand"
              value={option}
              checked={brand === option}
              onChange={() => onSelect(option)}
              className="sr-only"
            />
            {t.prepare.brands[option]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
