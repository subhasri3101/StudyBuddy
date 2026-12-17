import { Clock, Edit2, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { timetableApi } from '../../api/endpoints'
import Layout from '../../components/Layout'
import QuickSubjectControl from '../../components/planner/QuickSubjectControl'
import StudyMascot from '../../components/planner/StudyMascot'
import {
  SLOT_COLOR_PALETTE,
  getLocalDayName,
  getLocalTimeStr,
} from '../../components/planner/dateUtils'
import { useSubjects } from '../../context/SubjectsContext'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const EMPTY_FORM = {
  day: 'Monday',
  subject: '',
  start_time: '09:00',
  end_time: '10:00',
  note: '',
  slot_type: 'class',
  color: '#2563EB',
}

export default function TimetablePage() {
  const { subjects } = useSubjects()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  const loadTimetable = useCallback(async () => {
    try {
      const res = await timetableApi.list({
        local_day: getLocalDayName(),
        local_time: getLocalTimeStr(),
      })
      setData(res)
      setError('')
    } catch (err) {
      setError(err.message || 'Could not load timetable.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    timetableApi
      .list({
        local_day: getLocalDayName(),
        local_time: getLocalTimeStr(),
      })
      .then((res) => {
        if (active) {
          setData(res)
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load timetable.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const openAdd = (overrides = {}) => {
    const firstSubj = subjects[0]
    setEditingId(null)
    setForm({
      ...EMPTY_FORM,
      subject: firstSubj?.name || '',
      color: firstSubj?.color || '#2563EB',
      ...overrides,
    })
    setFormOpen(true)
    setError('')
  }

  const openEdit = (slot) => {
    setEditingId(slot.id)
    setForm({
      day: slot.day,
      subject: slot.subject,
      start_time: slot.start_time,
      end_time: slot.end_time,
      note: slot.note || '',
      slot_type: slot.slot_type || 'class',
      color: slot.color || '#2563EB',
    })
    setFormOpen(true)
    setError('')
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!form.subject.trim()) {
      setError('Please pick or Quick Add a subject first.')
      return
    }
    setSaving(true)
    setError('')
    try {
      if (editingId) {
        await timetableApi.update(editingId, form)
      } else {
        await timetableApi.create(form)
      }
      setFormOpen(false)
      setEditingId(null)
      await loadTimetable()
    } catch (err) {
      setError(err.message || 'Could not save timetable slot.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      await timetableApi.remove(id)
      await loadTimetable()
    } catch (err) {
      setError(err.message || 'Could not delete slot.')
    }
  }

  const todayDay = data?.today_day
  const nextSlotId = data?.next_upcoming_slot?.id
  const activeSlotId = data?.in_progress_slot?.id
  const totalSlots = (data?.slots || []).length

  return (
    <Layout title="Timetable">
      <div className="flex-between" style={{ marginBlockEnd: '1.25rem' }}>
        <p className="muted-caption" style={{ margin: 0 }}>
          Build your Monday–Saturday schedule using your own subjects. Free gaps (15+ mins) appear automatically!
        </p>
        <button type="button" className="btn btn-primary" onClick={() => openAdd()}>
          <Plus size={17} aria-hidden="true" />
          <span>Add Slot</span>
        </button>
      </div>

      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {/* Next Upcoming Banner */}
      {data?.in_progress_slot || data?.next_upcoming_slot ? (
        <div className="sage-callout flex-between" style={{ marginBlockEnd: '1.35rem' }}>
          <div className="flex-row">
            <Sparkles size={18} style={{ color: 'var(--success)' }} aria-hidden="true" />
            <div>
              <strong>
                {data.in_progress_slot ? 'Happening Now' : `Up Next Today (${todayDay})`}
              </strong>
              <div className="muted-caption">
                {(data.in_progress_slot || data.next_upcoming_slot).subject} ·{' '}
                <span className="tabular">
                  {(data.in_progress_slot || data.next_upcoming_slot).start_time} –{' '}
                  {(data.in_progress_slot || data.next_upcoming_slot).end_time}
                </span>
                {(data.in_progress_slot || data.next_upcoming_slot).note
                  ? ` · ${(data.in_progress_slot || data.next_upcoming_slot).note}`
                  : ''}
              </div>
            </div>
          </div>
          <span className="badge badge-success">Highlighted Below</span>
        </div>
      ) : null}

      {/* Add / Edit Slot Panel */}
      {formOpen ? (
        <section className="card playful-card" style={{ marginBlockEnd: '1.5rem' }} aria-label="Slot Editor">
          <div className="section-header">
            <h2>{editingId ? 'Edit Timetable Slot' : 'Add Timetable Slot'}</h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFormOpen(false)}>
              Close
            </button>
          </div>
          <form className="form-stack" onSubmit={handleSave}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="tt-day">Day</label>
                <select
                  id="tt-day"
                  value={form.day}
                  onChange={(e) => setForm((f) => ({ ...f, day: e.target.value }))}
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <QuickSubjectControl
                id="tt-subject"
                label="Subject"
                value={form.subject}
                onChange={(subjName, subjObj) =>
                  setForm((f) => ({
                    ...f,
                    subject: subjName,
                    color: subjObj?.color || f.color,
                  }))
                }
              />

              <div className="field">
                <label htmlFor="tt-start">Start Time</label>
                <input
                  id="tt-start"
                  type="time"
                  required
                  value={form.start_time}
                  onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="tt-end">End Time</label>
                <input
                  id="tt-end"
                  type="time"
                  required
                  value={form.end_time}
                  onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
                />
              </div>

              <div className="field">
                <label htmlFor="tt-type">Slot Type</label>
                <select
                  id="tt-type"
                  value={form.slot_type}
                  onChange={(e) => setForm((f) => ({ ...f, slot_type: e.target.value }))}
                >
                  <option value="class">Class / Lecture</option>
                  <option value="study">Self Study</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="tt-note">Location / Topic Note (optional)</label>
                <input
                  id="tt-note"
                  type="text"
                  placeholder="e.g. Library · Problem Sets"
                  value={form.note}
                  onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex-between">
              <div className="flex-row" role="group" aria-label="Slot color">
                <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>Color:</span>
                {SLOT_COLOR_PALETTE.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    aria-label={c.label}
                    className={`color-swatch ${form.color === c.value ? 'active' : ''}`}
                    style={{ background: c.value }}
                    onClick={() => setForm((f) => ({ ...f, color: c.value }))}
                  />
                ))}
              </div>
              <div className="flex-row">
                <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Slot'}
                </button>
              </div>
            </div>
          </form>
        </section>
      ) : null}

      {subjects.length === 0 && !formOpen && totalSlots === 0 ? (
        <section className="card playful-card empty-state-hero" style={{ marginBlockEnd: '1.5rem' }}>
          <StudyMascot mood="wave" size={108} />
          <h2 style={{ margin: 0 }}>Start With Your Own Subjects!</h2>
          <p className="muted-caption" style={{ maxInlineSize: '46ch', textAlign: 'center', margin: 0 }}>
            Add your subjects first (or click Add Slot to Quick-Add one right inside the form) to build your weekly timetable.
          </p>
          <div className="flex-row">
            <Link to="/subjects" className="btn btn-primary">
              <Plus size={17} aria-hidden="true" />
              <span>+ Add My First Subject</span>
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => openAdd()}>
              Add Slot Directly
            </button>
          </div>
        </section>
      ) : null}

      {loading && !data ? (
        <div className="card playful-card">
          <p>Loading weekly timetable...</p>
        </div>
      ) : (
        <div className="timetable-grid">
          {DAYS.map((day) => {
            const slots = data?.slots_by_day?.[day] || []
            const gaps = data?.gaps_by_day?.[day] || []
            const isToday = day === todayDay

            return (
              <section
                key={day}
                className={`timetable-day-col playful-card ${isToday ? 'is-today' : ''}`}
                aria-label={`${day} schedule`}
              >
                <div className="timetable-day-header">
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1rem' }}>{day}</h3>
                    <span className="muted-caption" style={{ fontSize: '0.76rem' }}>
                      {slots.length} slot(s)
                    </span>
                  </div>
                  <div className="flex-row" style={{ gap: '0.35rem' }}>
                    {isToday ? <span className="badge badge-success">Today</span> : null}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Add slot for ${day}`}
                      onClick={() => openAdd({ day })}
                    >
                      <Plus size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {slots.length === 0 ? (
                  <p className="muted-caption" style={{ paddingBlock: '0.5rem' }}>
                    Open day — click + to schedule a study block.
                  </p>
                ) : (
                  <div className="timetable-slots-stack">
                    {slots.map((slot, idx) => {
                      const gapAfter = gaps.find((g) => g.start_time === slot.end_time)
                      const isNext = slot.id === nextSlotId
                      const isActive = slot.id === activeSlotId
                      return (
                        <div key={slot.id} className="form-stack" style={{ gap: '0.5rem' }}>
                          <article
                            className={`tt-slot-card ${isNext || isActive ? 'tt-slot-highlighted' : ''}`}
                            style={{ borderInlineStartColor: slot.color || '#2563EB' }}
                          >
                            <div className="flex-between" style={{ gap: '0.4rem' }}>
                              <span className="tabular tt-time">
                                <Clock size={12} aria-hidden="true" /> {slot.start_time} – {slot.end_time}
                              </span>
                              {isActive ? (
                                <span className="badge badge-success">Now</span>
                              ) : isNext ? (
                                <span className="badge badge-primary">Up Next</span>
                              ) : null}
                            </div>
                            <strong style={{ color: 'var(--text-strong)', fontSize: '0.95rem' }}>
                              {slot.subject}
                            </strong>
                            {slot.note ? <div className="muted-caption">{slot.note}</div> : null}
                            <div className="flex-between" style={{ marginBlockStart: '0.25rem' }}>
                              <span className="badge badge-neutral">
                                {slot.slot_type === 'study' ? 'Study' : 'Class'}
                              </span>
                              <div className="flex-row" style={{ gap: '0.25rem' }}>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  aria-label={`Edit ${slot.subject}`}
                                  onClick={() => openEdit(slot)}
                                >
                                  <Edit2 size={14} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn danger"
                                  aria-label={`Delete ${slot.subject}`}
                                  onClick={() => handleDelete(slot.id)}
                                >
                                  <Trash2 size={14} aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </article>

                          {idx < slots.length - 1 && gapAfter ? (
                            <div className="tt-gap-pill">
                              <span>
                                Free Gap · <strong className="tabular">{gapAfter.duration_minutes}m</strong> (
                                {gapAfter.start_time}–{gapAfter.end_time})
                              </span>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: '0.15rem 0.45rem', minBlockSize: '26px', fontSize: '0.75rem' }}
                                onClick={() =>
                                  openAdd({
                                    day,
                                    start_time: gapAfter.start_time,
                                    end_time: gapAfter.end_time,
                                    slot_type: 'study',
                                    color: '#059669',
                                  })
                                }
                              >
                                + Fill Gap
                              </button>
                            </div>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </Layout>
  )
}
