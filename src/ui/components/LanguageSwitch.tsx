import { useI18n } from '../../i18n/context'
import { LANGUAGES } from '../../i18n/language'

/** Small ES / EN switch. Lives on the ink panel, so it uses the on-ink focus ring. */
export function LanguageSwitch() {
  const { language, setLanguage, t } = useI18n()
  return (
    <div role="group" aria-label={t.language.label} className="inline-flex rounded-lg border-2 border-rail-line p-0.5">
      {LANGUAGES.map((option) => {
        const selected = option === language
        return (
          <button
            key={option}
            type="button"
            lang={option}
            aria-pressed={selected}
            onClick={() => setLanguage(option)}
            className={`min-h-11 min-w-10 compact:min-w-0 rounded-md px-2 sm:min-w-12 sm:px-3 text-base font-bold ${
              selected ? 'bg-white text-ink' : 'text-rail-text hover:text-white'
            }`}
          >
            <span aria-hidden="true">{option.toUpperCase()}</span>
            <span className="sr-only">{t.language[option]}</span>
          </button>
        )
      })}
    </div>
  )
}
