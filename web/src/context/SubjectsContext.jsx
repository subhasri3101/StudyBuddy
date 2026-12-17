import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { subjectsApi } from '../api/endpoints'
import { useAuth } from './AuthContext'

const SubjectsContext = createContext(null)

export function SubjectsProvider({ children }) {
  const { user } = useAuth()
  const [subjects, setSubjects] = useState([])
  const [loading, setLoading] = useState(false)

  const refreshSubjects = useCallback(async () => {
    if (!user) {
      setSubjects([])
      return []
    }
    setLoading(true)
    try {
      const res = await subjectsApi.list()
      const list = res.subjects || []
      setSubjects(list)
      return list
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!user) return undefined
    let active = true
    subjectsApi
      .list()
      .then((res) => {
        if (active) setSubjects(res.subjects || [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [user])

  const visibleSubjects = user ? subjects : []

  const addSubject = useCallback(async (payload) => {
    const res = await subjectsApi.create(payload)
    const created = res.subject
    setSubjects((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
    )
    return created
  }, [])

  const updateSubject = useCallback(async (id, payload) => {
    const res = await subjectsApi.update(id, payload)
    const updated = res.subject
    setSubjects((prev) =>
      prev.map((s) => (s.id === id ? updated : s)).sort((a, b) => a.name.localeCompare(b.name)),
    )
    return updated
  }, [])

  const removeSubject = useCallback(async (id) => {
    await subjectsApi.remove(id)
    setSubjects((prev) => prev.filter((s) => s.id !== id))
  }, [])

  return (
    <SubjectsContext.Provider
      value={{
        subjects: visibleSubjects,
        loading,
        refreshSubjects,
        addSubject,
        updateSubject,
        removeSubject,
      }}
    >
      {children}
    </SubjectsContext.Provider>
  )
}

export function useSubjects() {
  const ctx = useContext(SubjectsContext)
  if (!ctx) throw new Error('useSubjects must be used within SubjectsProvider')
  return ctx
}
