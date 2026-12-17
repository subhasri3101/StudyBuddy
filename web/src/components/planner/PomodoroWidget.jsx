import { Pause, Play, RotateCcw, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { focusApi } from '../../api/endpoints'
import { useCelebration } from '../../context/CelebrationContext'
import { useSubjects } from '../../context/SubjectsContext'
import FocusPlantArt from './FocusPlantArt'
import QuickSubjectControl from './QuickSubjectControl'
import StudyMascot from './StudyMascot'
import { getLocalDateStr } from './dateUtils'

const PRESETS = [
  { label: '25m Focus', minutes: 25 },
  { label: '15m Sprint', minutes: 15 },
  { label: '1m Quick Sprout', minutes: 1 },
]

const PLANT_OPTIONS = [
  { id: 'sunflower', label: 'Sunflower' },
  { id: 'lotus', label: 'Lotus' },
  { id: 'bonsai', label: 'Study Tree' },
  { id: 'cactus', label: 'Cactus' },
  { id: 'fern', label: 'Fern' },
]

export default function PomodoroWidget({ onSessionCompleted }) {
  const { subjects } = useSubjects()
  const { celebrate } = useCelebration()

  const [durationMinutes, setDurationMinutes] = useState(25)
  const [secondsLeft, setSecondsLeft] = useState(25 * 60)
  const [running, setRunning] = useState(false)
  const [plantType, setPlantType] = useState('sunflower')
  const [subject, setSubject] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const completedRef = useRef(false)

  const selectedSubject = subject || subjects[0]?.name || ''

  const totalSeconds = durationMinutes * 60
  const progress = Math.round(((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100)

  const finishSession = useCallback(async () => {
    if (completedRef.current) return
    completedRef.current = true
    setRunning(false)
    setSaving(true)
    setError('')
    try {
      const res = await focusApi.completePomodoro({
        duration_minutes: durationMinutes,
        plant_type: plantType,
        subject: selectedSubject || 'Focus Session',
        activity_date: getLocalDateStr(),
      })
      const xp = res.reward?.xp_awarded || 25
      celebrate({
        xp,
        label: 'Plant bloomed in your Focus Garden!',
        badges: res.reward?.newly_unlocked_badges || [],
      })
      setFeedback(`Awesome! Plant saved to your Focus Garden (+${xp} XP) & Break Zone unlocked.`)
      onSessionCompleted?.(res)
    } catch (err) {
      setError(err.message || 'Could not record focus session.')
    } finally {
      setSaving(false)
    }
  }, [durationMinutes, plantType, selectedSubject, celebrate, onSessionCompleted])

  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          finishSession()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [running, finishSession])

  const selectPreset = (mins) => {
    completedRef.current = false
    setRunning(false)
    setFeedback('')
    setError('')
    setDurationMinutes(mins)
    setSecondsLeft(mins * 60)
  }

  const handleReset = () => {
    completedRef.current = false
    setRunning(false)
    setFeedback('')
    setError('')
    setSecondsLeft(durationMinutes * 60)
  }

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const secs = String(secondsLeft % 60).padStart(2, '0')

  return (
    <section className="card playful-card pomodoro-card" aria-label="Pomodoro Focus Timer">
      <div className="section-header">
        <div>
          <h2>Pomodoro Focus Garden</h2>
          <p className="muted-caption">Grow your plant step by step while you study to earn +25 XP</p>
        </div>
        <span className="badge badge-sage">
          <Sparkles size={13} aria-hidden="true" />
          <span>{progress}% Grown</span>
        </span>
      </div>

      {feedback ? (
        <div className="alert alert-success" role="status">
          {feedback}
        </div>
      ) : null}
      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="pomodoro-body">
        <div className="pomodoro-plant-stage">
          <div className="flex-row" style={{ justifyContent: 'center', gap: '0.5rem' }}>
            <FocusPlantArt plantType={plantType} progress={progress} size={118} animate={running} />
            <StudyMascot
              mood={running ? 'focus' : secondsLeft < totalSeconds && secondsLeft > 0 ? 'sleepy' : 'wave'}
              size={72}
            />
          </div>
          <div className="pomodoro-clock tabular" aria-live="off">
            {mins}:{secs}
          </div>
          <progress
            className="sb-progress sage"
            value={totalSeconds - secondsLeft}
            max={totalSeconds}
            aria-label="Focus session progress"
          />
        </div>

        <div className="form-stack" style={{ flex: '1 1 250px', minInlineSize: 0 }}>
          <div className="flex-row" role="group" aria-label="Timer duration presets">
            {PRESETS.map((p) => (
              <button
                key={p.minutes}
                type="button"
                className={`btn btn-sm ${durationMinutes === p.minutes ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => selectPreset(p.minutes)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="form-grid">
            <QuickSubjectControl
              id="pomo-subject"
              label="Focus Subject (optional)"
              value={selectedSubject}
              required={false}
              disabled={running}
              onChange={(subjName) => setSubject(subjName)}
            />

            <div className="field">
              <label htmlFor="pomo-plant">Choose Seed</label>
              <select
                id="pomo-plant"
                value={plantType}
                disabled={running}
                onChange={(e) => setPlantType(e.target.value)}
              >
                {PLANT_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex-row">
            {secondsLeft > 0 ? (
              <button
                type="button"
                className={`btn ${running ? 'btn-secondary' : 'btn-sage'}`}
                disabled={saving}
                onClick={() => {
                  setFeedback('')
                  setRunning((r) => !r)
                }}
              >
                {running ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                <span>{running ? 'Pause Focus' : secondsLeft < totalSeconds ? 'Resume Focus' : 'Start Focus Timer'}</span>
              </button>
            ) : null}

            <button type="button" className="btn btn-secondary" onClick={handleReset} disabled={saving}>
              <RotateCcw size={16} aria-hidden="true" />
              <span>{secondsLeft === 0 ? 'Plant Another' : 'Reset'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
