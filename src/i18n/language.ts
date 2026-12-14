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

/** The web wizard starts in Spanish. Android chooses its own app language independently. */
export function detectLanguage(): Language {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (isLanguage(stored)) return stored
  } catch {
    // Storage can be blocked (private mode, strict settings): use the default.
  }
  return 'es'
}

export function rememberLanguage(language: Language): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // Not being able to remember the choice only means asking again next visit.
  }
}
