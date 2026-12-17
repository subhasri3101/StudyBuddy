import { AlarmClock, BellOff, CheckCircle2, PlusCircle, Volume2, VolumeX } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { authApi, studyPlanApi } from '../api/endpoints'
import { playAlarmToneOnce, unlockAlarmAudio } from '../components/planner/alarmAudio'
import { getLocalDateStr } from '../components/planner/dateUtils'
import { useAuth } from './AuthContext'
import { useCelebration } from './CelebrationContext'

const SyllabusAlarmContext = createContext(null)

export function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds || 0))
  const hrs = Math.floor(safe / 3600)
  const mins = Math.floor((safe % 3600) / 60)
  const secs = safe % 60
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function SyllabusAlarmProvider({ children }) {
  const { user, setUserState } = useAuth()
  const { celebrate } = useCelebration()
  const [timers, setTimers] = useState({}) // { [taskId]: { secondsLeft, limitMinutes, task } }
  const [activeTaskId, setActiveTaskId] = useState(null)
  const [running, setRunning] = useState(false)
  const [expiredTask, setExpiredTask] = useState(null)
  const [alarmRinging, setAlarmRinging] = useState(false)
  const [planRevision, setPlanRevision] = useState(0)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  const dialogRef = useRef(null)
  const notificationAskedRef = useRef(false)
  const activeTaskRef = useRef(null)
  const timersRef = useRef({})

  const alarmPrefs = useMemo(
    () =>
      user?.alarm_prefs || {
        alarm_muted: false,
        alarm_tone: 'chime',
        alarm_volume: 0.7,
        default_session_minutes: 45,
      },
    [user?.alarm_prefs],
  )

  useEffect(() => {
    activeTaskRef.current = activeTaskId
  }, [activeTaskId])

  useEffect(() => {
    timersRef.current = timers
  }, [timers])

  const requestNotificationPermissionOnce = useCallback(() => {
    if (notificationAskedRef.current) return
    notificationAskedRef.current = true
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {})
    }
  }, [])

  const triggerBrowserNotification = useCallback((task) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    if (Notification.permission === 'granted') {
      try {
        new Notification(`Study Buddy · Time's up!`, {
          body: `Time's up for ${task.chapter || task.title}. Did you finish it?`,
        })
      } catch {
        // Ignore browser notification restrictions
      }
    }
  }, [])

  // Global ticking interval stays alive across all route changes
  useEffect(() => {
    if (!running || !activeTaskId) return undefined
    const interval = setInterval(() => {
      const tid = activeTaskRef.current
      if (!tid) return
      setTimers((prev) => {
        const entry = prev[tid]
        if (!entry) return prev
        if (entry.secondsLeft <= 1) {
          setRunning(false)
          setExpiredTask(entry.task)
          setAlarmRinging(true)
          triggerBrowserNotification(entry.task)
          return {
            ...prev,
            [tid]: { ...entry, secondsLeft: 0 },
          }
        }
        return {
          ...prev,
          [tid]: { ...entry, secondsLeft: entry.secondsLeft - 1 },
        }
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [running, activeTaskId, triggerBrowserNotification])

  // Gentle Web Audio alarm loop when alarmRinging && !alarm_muted
  useEffect(() => {
    if (!alarmRinging || alarmPrefs.alarm_muted) return undefined
    playAlarmToneOnce(alarmPrefs.alarm_tone, alarmPrefs.alarm_volume)
    const loop = setInterval(() => {
      playAlarmToneOnce(alarmPrefs.alarm_tone, alarmPrefs.alarm_volume)
    }, 2200)
    return () => clearInterval(loop)
  }, [alarmRinging, alarmPrefs.alarm_muted, alarmPrefs.alarm_tone, alarmPrefs.alarm_volume])

  // Open/close native <dialog> via showModal()
  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (expiredTask) {
      if (!dlg.open) dlg.showModal()
    } else if (dlg.open) {
      dlg.close()
    }
  }, [expiredTask])

  const startTaskTimer = useCallback(
    (task, customMinutes) => {
      unlockAlarmAudio()
      requestNotificationPermissionOnce()
      const mins = Math.max(
        1,
        Number(customMinutes ?? task.time_limit_minutes ?? task.duration_minutes ?? alarmPrefs.default_session_minutes ?? 45),
      )
      setTimers((prev) => {
        const existing = prev[task.id]
        const nextSeconds =
          existing && existing.secondsLeft > 0 && existing.limitMinutes === mins
            ? existing.secondsLeft
            : mins * 60
        return {
          ...prev,
          [task.id]: { secondsLeft: nextSeconds, limitMinutes: mins, task },
        }
      })
      setActiveTaskId(task.id)
      setRunning(true)
      setAlarmRinging(false)
      setExpiredTask(null)
    },
    [alarmPrefs.default_session_minutes, requestNotificationPermissionOnce],
  )

  const pauseTaskTimer = useCallback(() => {
    setRunning(false)
  }, [])

  const resetTaskTimer = useCallback(
    (task, customMinutes) => {
      const mins = Math.max(
        1,
        Number(customMinutes ?? task.time_limit_minutes ?? task.duration_minutes ?? alarmPrefs.default_session_minutes ?? 45),
      )
      if (activeTaskId === task.id) {
        setRunning(false)
      }
      setTimers((prev) => ({
        ...prev,
        [task.id]: { secondsLeft: mins * 60, limitMinutes: mins, task },
      }))
    },
    [activeTaskId, alarmPrefs.default_session_minutes],
  )

  const syncTaskLimit = useCallback((task, newMinutes) => {
    const mins = Math.max(1, Number(newMinutes || 45))
    setTimers((prev) => {
      if (!prev[task.id]) return prev
      return {
        ...prev,
        [task.id]: {
          ...prev[task.id],
          limitMinutes: mins,
          secondsLeft: mins * 60,
          task: { ...task, time_limit_minutes: mins },
        },
      }
    })
  }, [])

  const stopAlarmOnly = useCallback(() => {
    setAlarmRinging(false)
  }, [])

  const dismissAlarm = useCallback(() => {
    setAlarmRinging(false)
    setActionError('')
    setExpiredTask(null)
  }, [])

  const extendAlarm10Min = useCallback(() => {
    if (!expiredTask) return
    unlockAlarmAudio()
    const tid = expiredTask.id
    setTimers((prev) => ({
      ...prev,
      [tid]: {
        secondsLeft: 10 * 60,
        limitMinutes: 10,
        task: expiredTask,
      },
    }))
    setActiveTaskId(tid)
    setAlarmRinging(false)
    setExpiredTask(null)
    setRunning(true)
  }, [expiredTask])

  const markExpiredDone = useCallback(async () => {
    if (!expiredTask) return
    setActionBusy(true)
    setActionError('')
    try {
      const res = await studyPlanApi.toggleTask(expiredTask.id, 'done', getLocalDateStr())
      celebrate({
        xp: res.reward?.xp_awarded || 20,
        label: `Finished ${expiredTask.chapter || expiredTask.title}!`,
        badges: res.reward?.newly_unlocked_badges || [],
      })
      setPlanRevision((v) => v + 1)
      setAlarmRinging(false)
      setExpiredTask(null)
      if (activeTaskId === expiredTask.id) {
        setActiveTaskId(null)
        setRunning(false)
      }
    } catch (err) {
      setActionError(err.message || 'Could not mark task as done.')
    } finally {
      setActionBusy(false)
    }
  }, [expiredTask, activeTaskId, celebrate])

  const toggleMute = useCallback(async () => {
    const nextMuted = !alarmPrefs.alarm_muted
    try {
      const res = await authApi.updateProfile({
        alarm_prefs: { ...alarmPrefs, alarm_muted: nextMuted },
      })
      if (res.user) setUserState?.(res.user)
    } catch {
      // Non-blocking
    }
  }, [alarmPrefs, setUserState])

  const activeEntry = activeTaskId ? timers[activeTaskId] : null

  return (
    <SyllabusAlarmContext.Provider
      value={{
        timers,
        activeTaskId,
        activeEntry,
        running,
        alarmRinging,
        expiredTask,
        planRevision,
        alarmPrefs,
        startTaskTimer,
        pauseTaskTimer,
        resetTaskTimer,
        syncTaskLimit,
        stopAlarmOnly,
        dismissAlarm,
        toggleMute,
      }}
    >
      {children}

      {/* Native Modal Dialog for Syllabus Time-Limit Alarm */}
      <dialog
        ref={dialogRef}
        className="app-dialog alarm-dialog"
        aria-labelledby="alarm-dialog-title"
        onCancel={(e) => {
          e.preventDefault()
          dismissAlarm()
        }}
      >
        {expiredTask ? (
          <div className="form-stack">
            <div className="flex-between">
              <span className={`badge badge-warning ${alarmRinging ? 'alarm-bell-pulse' : ''}`}>
                <AlarmClock size={14} aria-hidden="true" />
                <span>Time Limit Reached · 00:00</span>
              </span>
              <div className="flex-row" style={{ gap: '0.4rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={toggleMute}
                  title={alarmPrefs.alarm_muted ? 'Unmute alarm' : 'Mute alarm'}
                >
                  {alarmPrefs.alarm_muted ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
                  <span>{alarmPrefs.alarm_muted ? 'Muted' : 'Mute'}</span>
                </button>
                {alarmRinging ? (
                  <button type="button" className="btn btn-danger btn-sm" onClick={stopAlarmOnly}>
                    <BellOff size={14} aria-hidden="true" />
                    <span>Stop Alarm</span>
                  </button>
                ) : null}
              </div>
            </div>

            <h1 id="alarm-dialog-title" style={{ fontSize: '1.3rem', margin: 0 }}>
              Time&apos;s up for {expiredTask.chapter || expiredTask.title}! Did you finish it?
            </h1>

            <p className="muted-caption" style={{ margin: 0 }}>
              <strong>{expiredTask.subject}</strong> · {expiredTask.title}
            </p>

            {actionError ? (
              <div className="alert alert-error" role="alert">
                {actionError}
              </div>
            ) : null}

            <div className="form-stack" style={{ gap: '0.6rem', marginBlockStart: '0.25rem' }}>
              <button
                type="button"
                className="btn btn-sage"
                autoFocus
                disabled={actionBusy}
                onClick={markExpiredDone}
              >
                <CheckCircle2 size={17} aria-hidden="true" />
                <span>{actionBusy ? 'Saving...' : 'Mark as Done (+20 XP)'}</span>
              </button>

              <button
                type="button"
                className="btn btn-primary"
                disabled={actionBusy}
                onClick={extendAlarm10Min}
              >
                <PlusCircle size={17} aria-hidden="true" />
                <span>Add +10 min Extension</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                disabled={actionBusy}
                onClick={dismissAlarm}
              >
                <span>Dismiss &amp; Stop Alarm</span>
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </SyllabusAlarmContext.Provider>
  )
}

export function useSyllabusAlarm() {
  const ctx = useContext(SyllabusAlarmContext)
  if (!ctx) throw new Error('useSyllabusAlarm must be used within SyllabusAlarmProvider')
  return ctx
}
