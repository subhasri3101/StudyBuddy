import { Calendar, CheckCircle2, Clock, Flame, Layers, Plus, Sparkles, Trophy } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { focusApi, studyPlanApi } from '../../api/endpoints'
import { StudentAvatar } from '../../components/illustrations/Avatars'
import Layout from '../../components/Layout'
import FocusPlantArt, { getPlantLabel } from '../../components/planner/FocusPlantArt'
import PomodoroWidget from '../../components/planner/PomodoroWidget'
import StudyMascot from '../../components/planner/StudyMascot'
import { getLocalDateStr, getLocalDayName, getLocalTimeStr } from '../../components/planner/dateUtils'
import { useAuth } from '../../context/AuthContext'
import { useCelebration } from '../../context/CelebrationContext'
import { useSubjects } from '../../context/SubjectsContext'
import { useSyllabusAlarm } from '../../context/SyllabusAlarmContext'

export default function DashboardPage() {
  const { user } = useAuth()
  const { subjects } = useSubjects()
  const { celebrate, isCheering } = useCelebration()
  const { planRevision, running: chapterTimerRunning } = useSyllabusAlarm()
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadOverview = useCallback(async () => {
    try {
      const data = await focusApi.overview({
        today: getLocalDateStr(),
        local_day: getLocalDayName(),
        local_time: getLocalTimeStr(),
      })
      setOverview(data)
      setError('')
    } catch (err) {
      setError(err.message || 'Could not load dashboard overview.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    focusApi
      .overview({
        today: getLocalDateStr(),
        local_day: getLocalDayName(),
        local_time: getLocalTimeStr(),
      })
      .then((data) => {
        if (active) {
          setOverview(data)
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load dashboard overview.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [planRevision])

  const toggleTodayTask = async (task) => {
    const nextStatus = task.status === 'done' ? 'pending' : 'done'
    try {
      const res = await studyPlanApi.toggleTask(task.id, nextStatus, getLocalDateStr())
      if (res.reward?.xp_awarded > 0) {
        celebrate({
          xp: res.reward.xp_awarded,
          label: 'Study task completed!',
          badges: res.reward.newly_unlocked_badges || [],
        })
      }
      await loadOverview()
    } catch (err) {
      setError(err.message)
    }
  }

  const profile = overview?.profile
  const summary = overview?.dashboard_summary
  const garden = overview?.focus_garden || []

  const avatarId = user?.avatar_id || profile?.avatar_id
  const avatarDataUrl = user?.avatar_data_url || profile?.avatar_data_url
  const displayTrack = user?.course_goal || user?.education_level || profile?.education_level || 'Personal Study Track'

  const hasSubjects = subjects.length > 0
  const tasksDoneCount = overview?.tasks_completed_count || 0
  const showQuickStart = !loading && (!hasSubjects || tasksDoneCount === 0)
  const mascotMood = isCheering ? 'cheer' : chapterTimerRunning ? 'focus' : 'wave'

  return (
    <Layout title="Home">
      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {loading && !overview ? (
        <div className="card playful-card">
          <p>Loading your study companion...</p>
        </div>
      ) : (
        <>
          {/* Hero Greeting + Animated Study Mascot + XP Bar */}
          <section className="adventure-hero playful-hero" aria-label="Focus profile summary">
            <div>
              <div className="adventure-identity">
                <Link to="/profile" title="Edit avatar & study profile" className="avatar-trigger-btn">
                  <StudentAvatar
                    avatarId={avatarId}
                    avatarDataUrl={avatarDataUrl}
                    size={68}
                    alt={user?.name}
                  />
                </Link>
                <div style={{ minInlineSize: 0 }}>
                  <div className="flex-row">
                    <h2 style={{ margin: 0, fontSize: '1.4rem' }}>
                      Hey {user?.name || profile?.display_alias}!
                    </h2>
                    <span className="badge badge-primary">{profile?.level_name || 'Rookie'}</span>
                  </div>
                  <p className="muted-caption" style={{ marginBlockStart: '0.25rem', marginBlockEnd: 0 }}>
                    {displayTrack} · <strong className="tabular">{profile?.xp_total || 0} XP</strong>
                    {profile?.next_level_name
                      ? ` · ${profile.next_level_xp - profile.xp_total} XP to ${profile.next_level_name}`
                      : ' · Max Tier!'}
                  </p>
                  {user?.bio_motto ? (
                    <p className="muted-caption" style={{ marginBlockStart: '0.2rem', fontStyle: 'italic' }}>
                      &ldquo;{user.bio_motto}&rdquo;
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex-between" style={{ marginBlockEnd: '0.35rem', fontSize: '0.84rem' }}>
                <strong>
                  Level {profile?.level || 1}: {profile?.level_name || 'Rookie'}
                </strong>
                <span className="tabular" style={{ color: 'var(--text-muted)' }}>
                  {profile?.progress_percent ?? 0}% to next level
                </span>
              </div>
              <progress
                className="sb-progress sage"
                value={profile?.progress_percent ?? 0}
                max={100}
                aria-label="XP level progress"
              />

              <div className="flex-row" style={{ marginBlockStart: '0.9rem' }}>
                <div className="streak-chip streak-flame-glow">
                  <Flame size={17} aria-hidden="true" />
                  <span className="tabular">{profile?.current_streak || 0} Day Streak</span>
                </div>
                <Link to="/rewards" className="btn btn-primary btn-sm">
                  <Trophy size={15} aria-hidden="true" />
                  <span>{overview?.break_zone_unlocked ? 'Play Break Games' : 'Rewards & Badges'}</span>
                </Link>
              </div>
            </div>

            <div className="mascot-hero-box">
              <StudyMascot
                mood={mascotMood}
                size={112}
                caption={
                  isCheering
                    ? 'Woohoo! Keep going!'
                    : chapterTimerRunning
                      ? 'Timer running — stay sharp!'
                      : 'Ready for a calm study win?'
                }
              />
            </div>
          </section>

          {/* Animated Empty State when 0 Custom Subjects exist */}
          {!hasSubjects ? (
            <section className="card playful-card empty-state-hero" style={{ marginBlockEnd: '1.5rem' }}>
              <StudyMascot mood="wave" size={108} />
              <h2 style={{ margin: 0, fontSize: '1.35rem' }}>Let&apos;s Pick Your Subjects First!</h2>
              <p className="muted-caption" style={{ maxInlineSize: '50ch', textAlign: 'center', margin: 0 }}>
                You don&apos;t have any subjects yet. Add your own courses, exam topics, or skills with fun colors and icons — zero presets forced on you!
              </p>
              <Link to="/subjects" className="btn btn-primary btn-lg">
                <Plus size={19} aria-hidden="true" />
                <span>+ Add My First Subject</span>
              </Link>
            </section>
          ) : null}

          {/* Quick-Start Tour / Checklist for First-Time Users (auto-hides once subject + 1 task completed) */}
          {showQuickStart ? (
            <section className="card playful-card quickstart-card" style={{ marginBlockEnd: '1.5rem' }}>
              <div className="section-header">
                <div>
                  <h2>Quick-Start Guide (3 Easy Steps)</h2>
                  <p className="muted-caption" style={{ margin: 0 }}>
                    Complete these simple steps to get rolling — this guide hides automatically once you earn your first task XP!
                  </p>
                </div>
                <span className="badge badge-primary">Getting Started</span>
              </div>
              <div className="step-guide-grid">
                <Link to="/subjects" className={`step-pill-card ${hasSubjects ? 'done' : ''}`}>
                  <span className="step-num">{hasSubjects ? '✓' : '1'}</span>
                  <div>
                    <strong>Add your first subject</strong>
                    <div className="muted-caption">Pick a custom name, emoji &amp; color</div>
                  </div>
                </Link>

                <Link to="/study-plan" className="step-pill-card">
                  <span className="step-num">2</span>
                  <div>
                    <strong>Create a note or Study Plan</strong>
                    <div className="muted-caption">Set chapter limits or jot reminders</div>
                  </div>
                </Link>

                <div className={`step-pill-card ${tasksDoneCount > 0 ? 'done' : ''}`}>
                  <span className="step-num">{tasksDoneCount > 0 ? '✓' : '3'}</span>
                  <div>
                    <strong>Complete 1 task or Focus Timer</strong>
                    <div className="muted-caption">Earn XP &amp; unlock Break Zone games!</div>
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {/* 4 Summary Metrics */}
          <section className="stat-strip" aria-label="Today's summary metrics">
            <div className="stat-cell playful-card">
              <div>
                <div className="stat-label">{summary?.today_day || 'Today'} Slots</div>
                <div className="stat-value">{summary?.today_slots?.length || 0}</div>
                <div className="stat-sub">
                  {summary?.next_upcoming_slot
                    ? `Next: ${summary.next_upcoming_slot.subject} (${summary.next_upcoming_slot.start_time})`
                    : 'No remaining slots today'}
                </div>
              </div>
              <div className="stat-icon">
                <Calendar size={20} aria-hidden="true" />
              </div>
            </div>

            <div className="stat-cell playful-card">
              <div>
                <div className="stat-label">Pending Notes</div>
                <div className="stat-value">{summary?.pending_notes_count || 0}</div>
                <div className="stat-sub">
                  {summary?.urgent_notes_count
                    ? `${summary.urgent_notes_count} urgent remaining`
                    : 'Keep notes tidy'}
                </div>
              </div>
              <div className="stat-icon" style={{ background: 'var(--amber-soft)', color: 'var(--warning)' }}>
                <Layers size={20} aria-hidden="true" />
              </div>
            </div>

            <div className="stat-cell playful-card">
              <div>
                <div className="stat-label">Today Study Plan</div>
                <div className="stat-value">
                  {(summary?.today_plan_tasks || []).filter((t) => t.status === 'done').length}/
                  {(summary?.today_plan_tasks || []).length}
                </div>
                <div className="stat-sub">+20 XP per slot · +50 XP full day</div>
              </div>
              <div className="stat-icon" style={{ background: 'var(--sage-soft)', color: 'var(--success)' }}>
                <CheckCircle2 size={20} aria-hidden="true" />
              </div>
            </div>

            <div className="stat-cell playful-card">
              <div>
                <div className="stat-label">Focus Garden</div>
                <div className="stat-value">{garden.length}</div>
                <div className="stat-sub">Plants grown from Pomodoros</div>
              </div>
              <div className="stat-icon" style={{ background: 'var(--sage-soft)', color: 'var(--success)' }}>
                <Sparkles size={20} aria-hidden="true" />
              </div>
            </div>
          </section>

          {/* Pomodoro Focus Timer */}
          <div style={{ marginBlockEnd: '1.5rem' }}>
            <PomodoroWidget onSessionCompleted={loadOverview} />
          </div>

          {/* Today's Timetable & Today's Study Plan */}
          <div className="grid-two">
            <section className="card playful-card">
              <div className="section-header">
                <h2>Today&apos;s Timetable ({summary?.today_day})</h2>
                <Link to="/timetable" className="btn btn-secondary btn-sm">
                  Full Week
                </Link>
              </div>
              {(summary?.today_slots || []).length === 0 ? (
                <p className="muted-caption">
                  No sessions scheduled for {summary?.today_day}.{' '}
                  <Link to="/timetable">Add a slot</Link>.
                </p>
              ) : (
                <div className="list-divided">
                  {summary.today_slots.map((slot) => {
                    const isUpNext = summary?.next_upcoming_slot?.id === slot.id
                    const isNow = summary?.in_progress_slot?.id === slot.id
                    return (
                      <div key={slot.id} className="list-row flex-between">
                        <div className="flex-row" style={{ alignItems: 'center' }}>
                          <span
                            className="color-dot"
                            style={{ background: slot.color || '#2563EB' }}
                            aria-hidden="true"
                          />
                          <div>
                            <strong>{slot.subject}</strong>
                            <div className="muted-caption">
                              <Clock size={12} aria-hidden="true" style={{ verticalAlign: 'middle' }} />{' '}
                              <span className="tabular">
                                {slot.start_time} – {slot.end_time}
                              </span>
                              {slot.note ? ` · ${slot.note}` : ''}
                            </div>
                          </div>
                        </div>
                        {isNow ? (
                          <span className="badge badge-success">Now</span>
                        ) : isUpNext ? (
                          <span className="badge badge-primary">Up Next</span>
                        ) : (
                          <span className="badge badge-neutral">
                            {slot.slot_type === 'study' ? 'Study' : 'Class'}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            <section className="card playful-card">
              <div className="section-header">
                <h2>Today&apos;s Study Plan Tasks</h2>
                <Link to="/study-plan" className="btn btn-secondary btn-sm">
                  Timers &amp; Plan
                </Link>
              </div>
              {(summary?.today_plan_tasks || []).length === 0 ? (
                <p className="muted-caption">
                  No study tasks for today yet.{' '}
                  <Link to="/study-plan">Build a Study Plan</Link>.
                </p>
              ) : (
                <div className="list-divided">
                  {summary.today_plan_tasks.map((task) => {
                    const done = task.status === 'done'
                    return (
                      <label key={task.id} className="list-row task-check-row">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggleTodayTask(task)}
                        />
                        <div style={{ flex: 1, minInlineSize: 0 }}>
                          <div style={{ textDecoration: done ? 'line-through' : 'none', fontWeight: 600 }}>
                            {task.title}
                          </div>
                          <div className="muted-caption">
                            {task.time_limit_minutes || task.duration_minutes}m limit · {task.difficulty}
                          </div>
                        </div>
                        <span className={`badge ${done ? 'badge-success' : 'badge-neutral'}`}>
                          {done ? 'Done' : '+20 XP'}
                        </span>
                      </label>
                    )
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Focus Garden Collection */}
          <section className="card playful-card">
            <div className="section-header">
              <h2>My Focus Garden</h2>
              <span className="badge badge-sage tabular">{garden.length} Grown</span>
            </div>
            {garden.length === 0 ? (
              <p className="muted-caption" style={{ margin: 0 }}>
                Finish a Pomodoro focus timer above to grow your first plant here!
              </p>
            ) : (
              <div className="garden-shelf">
                {garden.slice(0, 8).map((plant) => (
                  <div key={plant.id} className="garden-tile">
                    <FocusPlantArt plantType={plant.plant_type} progress={100} size={74} />
                    <strong style={{ fontSize: '0.86rem' }}>{getPlantLabel(plant.plant_type)}</strong>
                    <span className="muted-caption" style={{ fontSize: '0.76rem' }}>
                      {plant.subject} · {plant.duration_minutes}m
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </Layout>
  )
}
