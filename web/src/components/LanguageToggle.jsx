import { Languages } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../i18n/LanguageContext'

export default function LanguageToggle() {
  const { lang } = useLanguage()
  const { saveLanguage } = useAuth()

  const handleToggle = () => {
    saveLanguage(lang === 'en' ? 'ta' : 'en')
  }

  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={handleToggle}
      aria-label={lang === 'en' ? 'Switch language to Tamil' : 'Switch language to English'}
    >
      <Languages size={16} aria-hidden="true" />
      <span>{lang === 'en' ? 'தமிழ்' : 'English'}</span>
    </button>
  )
}
