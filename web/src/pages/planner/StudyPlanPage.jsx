import {
  AlarmClock,
  BellOff,
  CalendarClock,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { studyPlanApi } from '../../api/endpoints'
import Layout from '../../components/Layout'
import QuickSubjectControl from '../../components/planner/QuickSubjectControl'
import StudyMascot from '../../components/planner/StudyMascot'
import { EDUCATION_TRACKS, getLocalDateStr } from '../../components/planner/dateUtils'
import { useAuth } from '../../context/AuthContext'
import { useCelebration } from '../../context/CelebrationContext'
import { useSubjects } from '../../context/SubjectsContext'
import { formatCountdown, useSyllabusAlarm } from '../../context/SyllabusAlarmContext'

function defaultExamDate() {
  const dt = new Date()
  dt.setDate(dt.getDate() + 5)
  return getLocalDateStr(dt)
}

function DayCard({
  day,
  timers,
  activeTaskId,
  running,
  alarmPrefs,
  limitDrafts,
  setLimitDrafts,
  onToggleTask,
  onSaveLimit,
  onStartTimer,
  onPauseTimer,
  onResetTimer,
}) {
  const allDone = day.total_tasks > 0 && day.done_tasks === day.total_tasks
  return (
    <article
      className={`plan-day-card ${day.is_today ? 'is-today' : ''} ${day.is_revision_day ? 'is-revision' : ''}`}
    >
      <div className="flex-between" style={{ marginBlockEnd: '0.6rem' }}>
        <div>
          <strong style={{ color: 'var(--text-strong)' }}>{day.label}</strong>
          <div className="muted-caption">
            {day.weekday} · {day.total_minutes} mins
          </div>
        </div>
        <div className="flex-row" style={{ gap: '0.35rem' }}>
          {day.is_today ? <span className="badge badge-success">Today</span> : null}
          {day.is_past && !allDone ? <span className="badge badge-warning">Past Due</span> : null}
          {day.is_revision_day ? <span className="badge badge-primary">Revision Day</span> : null}
          {allDone ? (
            <span className="badge badge-sage">
              <CheckCircle2 size={12} aria-hidden="true" /> Completed
            </span>
          ) : null}
        </div>
      </div>

      <div className="list-divided">
        {day.tasks.map((task) => {
          const done = task.status === 'done'
          const savedLimit =
            task.time_limit_minutes ||
            task.duration_minutes ||
            alarmPrefs.default_session_minutes ||
            45
          const draftLimit = limitDrafts[task.id] ?? savedLimit
          const timerEntry = timers[task.id]
          const isCurrent = activeTaskId === task.id
          const isRunningHere = isCurrent && running
          const remainingSecs = timerEntry ? timerEntry.secondsLeft : Number(draftLimit) * 60

          return (
            <div key={task.id} className="list-row">
              <label className="task-check-row">
                <input type="checkbox" checked={done} onChange={() => onToggleTask(task)} />
                <div style={{ flex: 1, minInlineSize: 0 }}>
                  <div className="flex-row" style={{ gap: '0.4rem' }}>
                    <span
                      className="badge"
                      style={{
                        background: `${task.subject_color || '#2563EB'}18`,
                        color: task.subject_color || '#2563EB',
                        border: `1px solid ${task.subject_color || '#2563EB'}40`,
                        padding: '0.12rem 0.5rem',
                        fontSize: '0.73rem',
                      }}
                    >
                      <span>{task.subject_icon || '📚'}</span>
                      <span>{task.subject}</span>
                    </span>
                    <span
                      className={`badge ${
                        task.difficulty === 'Hard'
                          ? 'badge-danger'
                          : task.difficulty === 'Medium'
                            ? 'badge-warning'
                            : 'badge-sage'
                      }`}
                      style={{ padding: '0.1rem 0.45rem', fontSize: '0.7rem' }}
                    >
                      {task.difficulty}
                    </span>
                    {task.rescheduled ? <span className="badge badge-neutral">Rescheduled</span> : null}
                  </div>
                  <div
                    style={{
                      fontWeight: 600,
                      marginBlockStart: '0.25rem',
                      textDecoration: done ? 'line-through' : 'none',
                    }}
                  >
                    {task.title}
                  </div>
                </div>
                <span className={`badge ${done ? 'badge-success' : 'badge-neutral'}`}>
                  {done ? 'Done' : '+20 XP'}
                </span>
              </label>

              {!done ? (
                <div className={`task-timer-bar ${isRunningHere ? 'running' : ''}`}>
                  <div className="flex-row" style={{ gap: '0.4rem' }}>
                    <AlarmClock size={14} style={{ color: 'var(--navy)' }} aria-hidden="true" />
                    <label htmlFor={`limit-${task.id}`} style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                      Limit (m):
                    </label>
                    <input
                      id={`limit-${task.id}`}
                      type="number"
                      min={1}
                      max={480}
                      disabled={isRunningHere}
                      value={draftLimit}
                      onChange={(e) => setLimitDrafts((d) => ({ ...d, [task.id]: e.target.value }))}
                      onBlur={() => {
                        if (Number(draftLimit) !== Number(savedLimit)) {
                          onSaveLimit(task, draftLimit)
                        }
                      }}
                      style={{
                        inlineSize: '68px',
                        minBlockSize: '30px',
                        padding: '0.2rem 0.4rem',
                        fontSize: '0.84rem',
                      }}
                    />
                    {Number(draftLimit) !== Number(savedLimit) ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minBlockSize: '30px', padding: '0.2rem 0.55rem', fontSize: '0.76rem' }}
                        onClick={() => onSaveLimit(task, draftLimit)}
                      >
                        Save
                      </button>
                    ) : null}
                  </div>

                  <div className="flex-row" style={{ gap: '0.4rem' }}>
                    <span className={`tabular timer-readout ${isRunningHere ? 'active' : ''}`} aria-live="off">
                      {formatCountdown(remainingSecs)}
                    </span>
                    {isRunningHere ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ minBlockSize: '30px', padding: '0.2rem 0.6rem', fontSize: '0.76rem' }}
                        onClick={onPauseTimer}
                      >
                        <Pause size={13} aria-hidden="true" />
                        <span>Pause</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ minBlockSize: '30px', padding: '0.2rem 0.6rem', fontSize: '0.76rem' }}
                        onClick={() => onStartTimer(task, draftLimit, savedLimit)}
                      >
                        <Play size={13} aria-hidden="true" />
                        <span>Start Timer</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      title="Reset timer"
                      aria-label={`Reset timer for ${task.chapter || task.title}`}
                      onClick={() => onResetTimer(task, draftLimit)}
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </article>
  )
}

export default function StudyPlanPage() {
  const { user } = useAuth()
  const { subjects } = useSubjects()
  const { celebrate } = useCelebration()
  const {
    timers,
    activeTaskId,
    running,
    alarmRinging,
    planRevision,
    alarmPrefs,
    startTaskTimer,
    pauseTaskTimer,
    resetTaskTimer,
    syncTaskLimit,
    stopAlarmOnly,
    toggleMute,
  } = useSyllabusAlarm()

  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const [goalTitle, setGoalTitle] = useState(() => user?.course_goal || 'My Study Goal')
  const [educationLevel, setEducationLevel] = useState(
    () => user?.education_level || EDUCATION_TRACKS[1],
  )
  const [courseGoal, setCourseGoal] = useState(() => user?.course_goal || '')
  const [examDate, setExamDate] = useState(() => defaultExamDate())
  const [weekdayHours, setWeekdayHours] = useState(2.5)
  const [weekendHours, setWeekendHours] = useState(4)
  const [rows, setRows] = useState([{ subject: '', chapters: '', difficulty: 'Medium' }])
  const [generating, setGenerating] = useState(false)
  const [rescheduling, setRescheduling] = useState(false)
  const [limitDrafts, setLimitDrafts] = useState({})

  useEffect(() => {
    let active = true
    studyPlanApi
      .get(getLocalDateStr())
      .then((res) => {
        if (active) {
          setPlan(res.plan)
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load study plan.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [planRevision, subjects])

  const updateRow = (index, field, value) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)))
  }

  const addRow = () => {
    const used = new Set(rows.map((r) => r.subject))
    const nextSubj = subjects.find((s) => !used.has(s.name))?.name || subjects[0]?.name || ''
    setRows((prev) => [...prev, { subject: nextSubj, chapters: '', difficulty: 'Medium' }])
  }

  const removeRow = (index) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev))
  }

  const handleGenerate = async (e) => {
    e.preventDefault()
    setError('')
    setToast('')

    const todayStrVal = getLocalDateStr()
    if (!examDate || examDate < todayStrVal) {
      setError('Target / Exam date must be today or in the future.')
      return
    }
    const wdHours = Number(weekdayHours)
    const weHours = Number(weekendHours)
    if (!Number.isFinite(wdHours) || wdHours <= 0 || !Number.isFinite(weHours) || weHours <= 0) {
      setError('Weekday and weekend study hours must be greater than 0.')
      return
    }

    const validRows = rows.map((r, i) => ({
      ...r,
      subject: (r.subject || (i === 0 ? subjects[0]?.name || '' : '')).trim(),
      chapters: (r.chapters || '').trim(),
    }))

    if (!validRows.some((r) => r.subject)) {
      setError('Add or select at least one subject first.')
      return
    }
    const missingChapterRow = validRows.find((r) => r.subject && !r.chapters)
    if (missingChapterRow) {
      setError(`Please enter at least one chapter or topic for "${missingChapterRow.subject}".`)
      return
    }

    setGenerating(true)
    try {
      const res = await studyPlanApi.generate({
        goal_title: goalTitle.trim() || 'My Study Plan',
        education_level: educationLevel,
        course_goal: courseGoal.trim(),
        start_date: todayStrVal,
        exam_date: examDate,
        weekday_hours: wdHours,
        weekend_hours: weHours,
        subjects: validRows.filter((r) => r.subject && r.chapters),
      })
      setPlan(res.plan)
      setLimitDrafts({})
      setToast('Study Plan generated! Start any chapter timer below to begin.')
    } catch (err) {
      setError(err.message || 'Could not generate study plan.')
    } finally {
      setGenerating(false)
    }
  }

  const handleToggleTask = async (task) => {
    const nextStatus = task.status === 'done' ? 'pending' : 'done'
    setError('')
    try {
      const res = await studyPlanApi.toggleTask(task.id, nextStatus, getLocalDateStr())
      setPlan(res.plan)
      if (res.reward?.xp_awarded > 0) {
        celebrate({
          xp: res.reward.xp_awarded,
          label:
            res.reward.xp_awarded >= 70
              ? 'Full Day Sweep Bonus!'
              : `Finished ${task.chapter || task.subject}!`,
          badges: res.reward.newly_unlocked_badges || [],
        })
      }
    } catch (err) {
      setError(err.message || 'Could not update task.')
    }
  }

  const handleSaveTaskLimit = async (task, mins) => {
    const cleanMins = Math.max(1, Math.min(480, Math.round(Number(mins) || 45)))
    setError('')
    try {
      const res = await studyPlanApi.updateTaskTimer(task.id, cleanMins, getLocalDateStr())
      setPlan(res.plan)
      syncTaskLimit(task, cleanMins)
      setLimitDrafts((d) => ({ ...d, [task.id]: cleanMins }))
      setToast(`Saved ${cleanMins} min time limit for "${task.chapter || task.subject}".`)
    } catch (err) {
      setError(err.message || 'Could not save task time limit.')
    }
  }

  const handleStartTimer = async (task, draftLimit, savedLimit) => {
    const cleanDraft = Math.max(1, Math.min(480, Math.round(Number(draftLimit) || 45)))
    if (cleanDraft !== Number(savedLimit)) {
      await handleSaveTaskLimit(task, cleanDraft)
    }
    startTaskTimer({ ...task, time_limit_minutes: cleanDraft }, cleanDraft)
  }

  const handleReschedule = async () => {
    setRescheduling(true)
    setError('')
    try {
      const res = await studyPlanApi.reschedule(getLocalDateStr())
      setPlan(res.plan)
      setToast(res.message)
    } catch (err) {
      setError(err.message || 'Could not reschedule tasks.')
    } finally {
      setRescheduling(false)
    }
  }

  const missedCount = plan?.summary?.missed_tasks_count || 0
  const groupedDays = plan?.grouped_days || { today: [], upcoming: [], completed: [] }

  return (
    <Layout title="Study Plan">
      {/* Simple 3-Step Visual Guide */}
      <section className="step-guide-grid" style={{ marginBlockEnd: '1.35rem' }} aria-label="How Study Plan works">
        <div className="step-pill-card done">
          <span className="step-num">1</span>
          <div>
            <strong>Add your subject &amp; chapters</strong>
            <div className="muted-caption">Pick difficulty &amp; target date</div>
          </div>
        </div>
        <div className="step-pill-card done">
          <span className="step-num">2</span>
          <div>
            <strong>Set a time limit</strong>
            <div className="muted-caption">Saved automatically per task</div>
          </div>
        </div>
        <div className="step-pill-card done">
          <span className="step-num">3</span>
          <div>
            <strong>Start timer &amp; earn XP!</strong>
            <div className="muted-caption">Audio alarm + +20 XP rewards</div>
          </div>
        </div>
      </section>

      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}
      {toast ? (
        <div className="alert alert-success" role="status">
          {toast}
        </div>
      ) : null}

      {/* Empty State Banner if 0 custom subjects exist */}
      {subjects.length === 0 ? (
        <section className="card playful-card empty-state-hero" style={{ marginBlockEnd: '1.5rem' }}>
          <StudyMascot mood="wave" size={108} />
          <h2 style={{ margin: 0 }}>Add a Subject First!</h2>
          <p className="muted-caption" style={{ maxInlineSize: '48ch', textAlign: 'center', margin: 0 }}>
            Create at least one custom subject in My Subjects (or use the inline &ldquo;+ Quick Add Subject&rdquo; button below) to generate a Study Plan.
          </p>
          <Link to="/subjects" className="btn btn-primary btn-lg">
            <Plus size={18} aria-hidden="true" />
            <span>+ Add My First Subject</span>
          </Link>
        </section>
      ) : null}

      {/* Smart Generator Form */}
      <section className="card playful-card" style={{ marginBlockEnd: '1.5rem' }}>
        <div className="section-header">
          <div>
            <h2>Smart Plan Generator</h2>
            <p className="muted-caption">
              Hard subjects receive more practice blocks, and the final 1–2 days are reserved for calm revision.
            </p>
          </div>
          <span className="badge badge-primary">
            <Sparkles size={13} aria-hidden="true" />
            <span>Custom Subjects</span>
          </span>
        </div>

        <form className="form-stack" noValidate onSubmit={handleGenerate}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="plan-title">Goal / Exam Name</label>
              <input
                id="plan-title"
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="plan-track">Education Level / Track</label>
              <select
                id="plan-track"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
              >
                {EDUCATION_TRACKS.map((track) => (
                  <option key={track} value={track}>
                    {track}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="plan-course">Course / Goal Detail (optional)</label>
              <input
                id="plan-course"
                type="text"
                placeholder="e.g., Semester Finals, Coding Bootcamp"
                value={courseGoal}
                onChange={(e) => setCourseGoal(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="plan-date">Target Date</label>
              <input
                id="plan-date"
                type="date"
                required
                min={getLocalDateStr()}
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="plan-weekday-hrs">Weekday Hours / Day</label>
              <input
                id="plan-weekday-hrs"
                type="number"
                step="0.5"
                min="0.5"
                max="12"
                required
                value={weekdayHours}
                onChange={(e) => setWeekdayHours(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="plan-weekend-hrs">Weekend Hours / Day</label>
              <input
                id="plan-weekend-hrs"
                type="number"
                step="0.5"
                min="0.5"
                max="14"
                required
                value={weekendHours}
                onChange={(e) => setWeekendHours(e.target.value)}
              />
            </div>
          </div>

          <div>
            <div className="flex-between" style={{ marginBlockEnd: '0.6rem' }}>
              <strong style={{ fontSize: '0.92rem' }}>Your Subjects, Chapters &amp; Difficulty</strong>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addRow}>
                <Plus size={14} aria-hidden="true" />
                <span>Add Another Subject</span>
              </button>
            </div>

            <div className="form-stack" style={{ gap: '0.75rem' }}>
              {rows.map((row, idx) => (
                <div key={idx} className="plan-subject-card-row">
                  <div style={{ flex: '1 1 220px' }}>
                    <QuickSubjectControl
                      id={`ps-subj-${idx}`}
                      label={`Subject ${idx + 1}`}
                      value={row.subject || (idx === 0 ? subjects[0]?.name || '' : '')}
                      onChange={(subjName) => updateRow(idx, 'subject', subjName)}
                    />
                  </div>
                  <div className="field" style={{ flex: '2 1 220px' }}>
                    <label htmlFor={`ps-ch-${idx}`}>Chapters / Topics (comma-separated)</label>
                    <input
                      id={`ps-ch-${idx}`}
                      type="text"
                      required
                      placeholder="e.g. Chapter 1, Chapter 2"
                      value={row.chapters}
                      onChange={(e) => updateRow(idx, 'chapters', e.target.value)}
                    />
                  </div>
                  <div className="field" style={{ flex: '0 1 140px' }}>
                    <label htmlFor={`ps-diff-${idx}`}>Difficulty</label>
                    <select
                      id={`ps-diff-${idx}`}
                      value={row.difficulty}
                      onChange={(e) => updateRow(idx, 'difficulty', e.target.value)}
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label="Remove subject row"
                    disabled={rows.length <= 1}
                    onClick={() => removeRow(idx)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex-row">
            <button type="submit" className="btn btn-primary" disabled={generating}>
              <CalendarClock size={16} aria-hidden="true" />
              <span>{generating ? 'Building Schedule...' : 'Generate My Study Plan'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Active Study Plan Checklist grouped into Today / Upcoming / Completed */}
      {loading && !plan ? (
        <div className="card playful-card">
          <p>Loading study plan...</p>
        </div>
      ) : !plan ? (
        <div className="card playful-card empty-state-compact">
          <StudyMascot mood="wave" size={92} />
          <p className="muted-caption" style={{ margin: 0 }}>
            Fill in your subjects and chapters above, then click <strong>Generate My Study Plan</strong> to launch your checklist &amp; chapter alarms!
          </p>
        </div>
      ) : (
        <section className="card playful-card">
          <div className="section-header">
            <div>
              <h2>{plan.goal_title}</h2>
              <p className="muted-caption">
                Target Date: <strong className="tabular">{plan.exam_date}</strong> ·{' '}
                <span className="tabular">
                  {plan.summary?.completed_tasks || 0}/{plan.summary?.total_tasks || 0} tasks done (
                  {plan.summary?.completion_percent || 0}%)
                </span>
              </p>
            </div>
            <div className="flex-row">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={toggleMute}
                title={alarmPrefs.alarm_muted ? 'Unmute alarm audio' : 'Mute alarm audio'}
              >
                {alarmPrefs.alarm_muted ? (
                  <VolumeX size={14} aria-hidden="true" />
                ) : (
                  <Volume2 size={14} aria-hidden="true" />
                )}
                <span>{alarmPrefs.alarm_muted ? 'Alarm Muted' : 'Alarm Sound On'}</span>
              </button>

              {alarmRinging ? (
                <button type="button" className="btn btn-danger btn-sm" onClick={stopAlarmOnly}>
                  <BellOff size={14} aria-hidden="true" />
                  <span>Stop Alarm</span>
                </button>
              ) : null}

              {missedCount > 0 ? (
                <span className="badge badge-warning tabular">{missedCount} missed past task(s)</span>
              ) : null}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={rescheduling}
                onClick={handleReschedule}
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>{rescheduling ? 'Rescheduling...' : 'Reschedule Missed Tasks'}</span>
              </button>
            </div>
          </div>

          <progress
            className="sb-progress sage"
            style={{ marginBlockEnd: '1.35rem' }}
            value={plan.summary?.completed_tasks || 0}
            max={Math.max(1, plan.summary?.total_tasks || 1)}
            aria-label="Overall study plan completion"
          />

          <div className="form-stack" style={{ gap: '1.5rem' }}>
            {groupedDays.today.length > 0 ? (
              <div>
                <h3 style={{ marginBlockEnd: '0.75rem', fontSize: '1.08rem' }}>
                  Today &amp; Active Focus ({groupedDays.today.length})
                </h3>
                <div className="plan-days-grid">
                  {groupedDays.today.map((day) => (
                    <DayCard
                      key={day.date}
                      day={day}
                      timers={timers}
                      activeTaskId={activeTaskId}
                      running={running}
                      alarmPrefs={alarmPrefs}
                      limitDrafts={limitDrafts}
                      setLimitDrafts={setLimitDrafts}
                      onToggleTask={handleToggleTask}
                      onSaveLimit={handleSaveTaskLimit}
                      onStartTimer={handleStartTimer}
                      onPauseTimer={pauseTaskTimer}
                      onResetTimer={resetTaskTimer}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {groupedDays.upcoming.length > 0 ? (
              <div>
                <h3 style={{ marginBlockEnd: '0.75rem', fontSize: '1.08rem' }}>
                  Upcoming Days ({groupedDays.upcoming.length})
                </h3>
                <div className="plan-days-grid">
                  {groupedDays.upcoming.map((day) => (
                    <DayCard
                      key={day.date}
                      day={day}
                      timers={timers}
                      activeTaskId={activeTaskId}
                      running={running}
                      alarmPrefs={alarmPrefs}
                      limitDrafts={limitDrafts}
                      setLimitDrafts={setLimitDrafts}
                      onToggleTask={handleToggleTask}
                      onSaveLimit={handleSaveTaskLimit}
                      onStartTimer={handleStartTimer}
                      onPauseTimer={pauseTaskTimer}
                      onResetTimer={resetTaskTimer}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            {groupedDays.completed.length > 0 ? (
              <div>
                <h3 style={{ marginBlockEnd: '0.75rem', fontSize: '1.08rem', color: 'var(--success)' }}>
                  Completed Days ({groupedDays.completed.length})
                </h3>
                <div className="plan-days-grid">
                  {groupedDays.completed.map((day) => (
                    <DayCard
                      key={day.date}
                      day={day}
                      timers={timers}
                      activeTaskId={activeTaskId}
                      running={running}
                      alarmPrefs={alarmPrefs}
                      limitDrafts={limitDrafts}
                      setLimitDrafts={setLimitDrafts}
                      onToggleTask={handleToggleTask}
                      onSaveLimit={handleSaveTaskLimit}
                      onStartTimer={handleStartTimer}
                      onPauseTimer={pauseTaskTimer}
                      onResetTimer={resetTaskTimer}
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      )}
    </Layout>
  )
}
