import { en } from './en'
import { es } from './es'
import type { Dictionary } from './es'

export const LANGUAGES = ['es', 'en'] as const
export type Language = (typeof LANGUAGES)[number]

export const DICTIONARIES: Readonly<Record<Language, Dictionary>> = { es, en }

const STORAGE_KEY = 'abueloos-instalador.language'

function isLanguage(value: string | null): value is Language {
  return LANGUAGES.some((language) => language === value)
}

/** Locales of Spain's co-official languages also get Spanish: their speakers read it, and the page has no Catalan, Galician or Basque. */
const SPANISH_LOCALE = /^(es|ca|gl|eu)(-|$)/i

/** Spanish for Spanish (and Spain's other languages), English for everyone else. */
export function languageFromLocale(locale: string | undefined): Language {
  return locale !== undefined && SPANISH_LOCALE.test(locale) ? 'es' : 'en'
}

/** The language the person chose before, or the browser's language. */
export function detectLanguage(): Language {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (isLanguage(stored)) return stored
  } catch {
    // Storage can be blocked (private mode, strict settings): fall back to the browser language.
  }
  return languageFromLocale(navigator.language)
}

export function rememberLanguage(language: Language): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // Not being able to remember the choice only means asking again next visit.
  }
}
