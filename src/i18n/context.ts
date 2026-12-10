import { createContext, useContext } from 'react'
import type { Dictionary } from './es'
import type { Language } from './language'

export interface I18n {
  readonly language: Language
  readonly t: Dictionary
  setLanguage(language: Language): void
}

export const I18nContext = createContext<I18n | null>(null)

export function useI18n(): I18n {
  const value = useContext(I18nContext)
  if (value === null) throw new Error('useI18n must be used inside <I18nProvider>')
  return value
}
