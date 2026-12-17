import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { apiFetch } from '../api/client'
import { useLanguage } from '../i18n/LanguageContext'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const { setLanguage } = useLanguage()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('sb_token')))

  useEffect(() => {
    const token = localStorage.getItem('sb_token')
    if (!token) return undefined
    let active = true
    apiFetch('/auth/me')
      .then((data) => {
        if (!active) return
        setUser(data.user)
        if (data.user?.preferred_language) {
          setLanguage(data.user.preferred_language)
        }
      })
      .catch(() => {
        if (!active) return
        localStorage.removeItem('sb_token')
        setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [setLanguage])

  const login = useCallback(
    async (email, password) => {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      localStorage.setItem('sb_token', data.access_token)
      setUser(data.user)
      if (data.user?.preferred_language) {
        setLanguage(data.user.preferred_language)
      }
      return data.user
    },
    [setLanguage],
  )

  const register = useCallback(
    async (payload) => {
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ ...payload, role: 'student' }),
      })
      localStorage.setItem('sb_token', data.access_token)
      setUser(data.user)
      if (data.user?.preferred_language) {
        setLanguage(data.user.preferred_language)
      }
      return data.user
    },
    [setLanguage],
  )

  const logout = useCallback(() => {
    localStorage.removeItem('sb_token')
    setUser(null)
  }, [])

  const saveLanguage = useCallback(
    async (nextLang) => {
      setLanguage(nextLang)
      if (localStorage.getItem('sb_token')) {
        try {
          const data = await apiFetch('/auth/language', {
            method: 'PATCH',
            body: JSON.stringify({ preferred_language: nextLang }),
          })
          setUser(data.user)
        } catch {
          // Local language updates immediately even if offline
        }
      }
    },
    [setLanguage],
  )

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, saveLanguage, setUserState: setUser }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
