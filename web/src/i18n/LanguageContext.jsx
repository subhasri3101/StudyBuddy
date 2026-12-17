import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import en from './en.json'
import ta from './ta.json'

const TRANSLATIONS = { en, ta }
const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = localStorage.getItem('sb_lang')
    return saved === 'ta' ? 'ta' : 'en'
  })

  useEffect(() => {
    localStorage.setItem('sb_lang', lang)
    document.documentElement.lang = lang
  }, [lang])

  const setLanguage = useCallback((nextLang) => {
    setLangState(nextLang === 'ta' ? 'ta' : 'en')
  }, [])

  const toggleLanguage = useCallback(() => {
    setLangState((prev) => (prev === 'en' ? 'ta' : 'en'))
  }, [])

  const t = useCallback(
    (key) => {
      const parts = key.split('.')
      let cur = TRANSLATIONS[lang]
      for (const p of parts) {
        if (cur && typeof cur === 'object' && p in cur) {
          cur = cur[p]
        } else {
          cur = null
          break
        }
      }
      if (cur !== null && cur !== undefined) return cur
      // Fallback to English
      let fb = TRANSLATIONS.en
      for (const p of parts) {
        if (fb && typeof fb === 'object' && p in fb) {
          fb = fb[p]
        } else {
          return key
        }
      }
      return fb
    },
    [lang],
  )

  const pickText = useCallback(
    (enText, taText) => {
      if (lang === 'ta') return taText || enText || ''
      return enText || taText || ''
    },
    [lang],
  )

  return (
    <LanguageContext.Provider value={{ lang, setLanguage, toggleLanguage, t, pickText }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider')
  return ctx
}
