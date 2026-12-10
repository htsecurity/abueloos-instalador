import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { I18nContext } from './context'
import type { I18n } from './context'
import { detectLanguage, DICTIONARIES, rememberLanguage } from './language'
import type { Language } from './language'

interface I18nProviderProps {
  readonly children: ReactNode
}

export function I18nProvider({ children }: I18nProviderProps) {
  const [language, setCurrentLanguage] = useState<Language>(detectLanguage)
  const t = DICTIONARIES[language]

  useEffect(() => {
    document.documentElement.lang = language
    document.title = t.meta.title
  }, [language, t])

  const setLanguage = useCallback((next: Language): void => {
    rememberLanguage(next)
    setCurrentLanguage(next)
  }, [])

  const value = useMemo<I18n>(() => ({ language, t, setLanguage }), [language, t, setLanguage])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
