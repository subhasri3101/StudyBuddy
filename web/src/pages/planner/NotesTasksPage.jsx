import { Check, NotebookPen, Plus, Save, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { notesApi } from '../../api/endpoints'
import Layout from '../../components/Layout'
import QuickSubjectControl from '../../components/planner/QuickSubjectControl'
import StudyMascot from '../../components/planner/StudyMascot'
import { getLocalDateStr } from '../../components/planner/dateUtils'
import { useCelebration } from '../../context/CelebrationContext'
import { useSubjects } from '../../context/SubjectsContext'

const STATUS_ORDER = ['pending', 'in_progress', 'done']
const STATUS_LABELS = {
  pending: 'Pending',
  in_progress: 'In Progress',
  done: 'Done',
}

export default function NotesTasksPage() {
  const { subjects } = useSubjects()
  const { celebrate } = useCelebration()

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const [form, setForm] = useState({
    title: '',
    subject: '',
    due_date: getLocalDateStr(),
    priority: 'normal',
  })
  const [adding, setAdding] = useState(false)

  const [activePadSubject, setActivePadSubject] = useState('')
  const [padDraft, setPadDraft] = useState('')
  const [padDirty, setPadDirty] = useState(false)
  const [padSavedMsg, setPadSavedMsg] = useState('')

  const selectedNoteSubject = form.subject || subjects[0]?.name || ''
  const selectedPadSubject = activePadSubject || subjects[0]?.name || ''

  const loadNotes = useCallback(async (keepPadSubject) => {
    try {
      const res = await notesApi.list()
      setData(res)
      const subj = keepPadSubject || selectedPadSubject
      if (subj) {
        setPadDraft(res.scratchpads?.[subj] ?? '')
      }
      setPadDirty(false)
      setError('')
    } catch (err) {
      setError(err.message || 'Could not load notes.')
    } finally {
      setLoading(false)
    }
  }, [selectedPadSubject])

  useEffect(() => {
    let active = true
    notesApi
      .list()
      .then((res) => {
        if (active) {
          setData(res)
          const first = subjects[0]?.name || res.subject_progress?.[0]?.subject || ''
          if (first) {
            setPadDraft(res.scratchpads?.[first] ?? '')
          }
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load notes.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [subjects])

  const handleSelectPadSubject = (subj) => {
    setActivePadSubject(subj)
    setPadDraft(data?.scratchpads?.[subj] ?? '')
    setPadDirty(false)
    setPadSavedMsg('')
  }

  const handleAddNote = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) return
    if (!selectedNoteSubject.trim()) {
      setError('Pick or Quick-Add a subject first.')
      return
    }
    setAdding(true)
    setError('')
    try {
      await notesApi.create({ ...form, subject: selectedNoteSubject })
      setForm((f) => ({ ...f, title: '' }))
      await loadNotes()
    } catch (err) {
      setError(err.message || 'Could not add note.')
    } finally {
      setAdding(false)
    }
  }

  const setExactStatus = async (note, nextStatus) => {
    setError('')
    try {
      const res = await notesApi.toggleStatus(note.id, nextStatus, getLocalDateStr())
      if (res.reward?.xp_awarded > 0) {
        celebrate({
          xp: res.reward.xp_awarded,
          label: `Finished "${note.title}"!`,
          badges: res.reward.newly_unlocked_badges || [],
        })
      }
      await loadNotes()
    } catch (err) {
      setError(err.message || 'Could not update note status.')
    }
  }

  const cycleStatus = async (note) => {
    const idx = STATUS_ORDER.indexOf(note.status)
    const next = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length]
    await setExactStatus(note, next)
  }

  const handleDeleteNote = async (id) => {
    try {
      await notesApi.remove(id)
      await loadNotes()
    } catch (err) {
      setError(err.message || 'Could not delete note.')
    }
  }

  const handleSavePad = async () => {
    if (!selectedPadSubject) return
    setError('')
    try {
      await notesApi.saveScratchpad(selectedPadSubject, padDraft)
      setPadSavedMsg(`Saved ${selectedPadSubject} scratchpad`)
      setPadDirty(false)
      await loadNotes(selectedPadSubject)
    } catch (err) {
      setError(err.message || 'Could not save scratchpad.')
    }
  }

  const allNotes = data?.notes || []
  const subjectProgress = data?.subject_progress || []
  const knownSubjects = Array.from(
    new Set([...subjects.map((s) => s.name), ...subjectProgress.map((s) => s.subject)]),
  )

  const filteredNotes = allNotes.filter((n) => {
    if (subjectFilter !== 'ALL' && n.subject !== subjectFilter) return false
    if (statusFilter !== 'ALL' && n.status !== statusFilter) return false
    return true
  })

  return (
    <Layout title="Notes & Tasks">
      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {/* Add Pending Note Form */}
      <section className="card playful-card" style={{ marginBlockEnd: '1.5rem' }}>
        <div className="section-header">
          <div>
            <h2>Add Remaining Note / Task</h2>
            <p className="muted-caption">Check off a pending note to earn +10 XP and unlock Break Games.</p>
          </div>
          <span className="badge badge-sage">+10 XP on Done</span>
        </div>

        <form className="form-grid" onSubmit={handleAddNote} style={{ alignItems: 'end' }}>
          <div className="field" style={{ gridColumn: 'span 2' }}>
            <label htmlFor="note-title">What do you need to finish?</label>
            <input
              id="note-title"
              type="text"
              required
              placeholder="e.g. Finish Week 4 Summary Notes"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>

          <QuickSubjectControl
            id="note-subj"
            label="Subject"
            value={selectedNoteSubject}
            onChange={(subjName) => setForm((f) => ({ ...f, subject: subjName }))}
          />

          <div className="field">
            <label htmlFor="note-due">Due Date</label>
            <input
              id="note-due"
              type="date"
              value={form.due_date}
              onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="note-prio">Priority</label>
            <select
              id="note-prio"
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
            >
              <option value="normal">Normal</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          <button type="submit" className="btn btn-primary" disabled={adding}>
            <Plus size={16} aria-hidden="true" />
            <span>{adding ? 'Adding...' : 'Add Note'}</span>
          </button>
        </form>
      </section>

      {/* Progress per Subject */}
      {subjectProgress.length > 0 ? (
        <section className="card playful-card" style={{ marginBlockEnd: '1.5rem' }}>
          <div className="section-header">
            <h2>Subject Progress</h2>
            <span className="muted-caption">
              {data?.summary?.done_count || 0} / {data?.summary?.total || 0} completed
            </span>
          </div>
          <div className="subject-progress-grid">
            {subjectProgress.map((sp) => (
              <div key={sp.subject} className="subject-prog-card">
                <div className="flex-between" style={{ marginBlockEnd: '0.4rem' }}>
                  <strong>{sp.subject}</strong>
                  <span className="badge badge-neutral tabular">
                    {sp.done}/{sp.total} ({sp.percent}%)
                  </span>
                </div>
                <progress
                  className="sb-progress sage"
                  value={sp.done}
                  max={Math.max(1, sp.total)}
                  aria-label={`${sp.subject} notes progress`}
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Checklist + Subject Scratchpad Split */}
      <div className="grid-asymmetric">
        <section className="card playful-card">
          <div className="section-header">
            <h2>Checklist ({filteredNotes.length})</h2>
            <div className="flex-row">
              <select
                aria-label="Filter by subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                style={{ minInlineSize: '140px' }}
              >
                <option value="ALL">All Subjects</option>
                {knownSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ minInlineSize: '130px' }}
              >
                <option value="ALL">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
          </div>

          {loading && !data ? (
            <p>Loading notes...</p>
          ) : filteredNotes.length === 0 ? (
            <div className="empty-state-compact">
              <StudyMascot mood="wave" size={88} />
              <p className="muted-caption" style={{ margin: 0 }}>
                {knownSubjects.length === 0
                  ? 'Add a subject via "+ Quick Add Subject" above, then add your first note!'
                  : 'No notes match this filter yet. Add a note above to get started!'}
              </p>
            </div>
          ) : (
            <div className="list-divided">
              {filteredNotes.map((note) => {
                const isDone = note.status === 'done'
                return (
                  <div key={note.id} className="list-row note-item-row">
                    <button
                      type="button"
                      className={`status-cycle-btn ${note.status}`}
                      onClick={() => cycleStatus(note)}
                      title="Click to cycle status (Pending → In Progress → Done)"
                      aria-label={`Toggle status for ${note.title}, currently ${STATUS_LABELS[note.status]}`}
                    >
                      {isDone ? <Check size={16} aria-hidden="true" /> : null}
                    </button>

                    <div style={{ flex: 1, minInlineSize: 0 }}>
                      <div className="flex-row" style={{ gap: '0.45rem' }}>
                        <strong style={{ textDecoration: isDone ? 'line-through' : 'none' }}>
                          {note.title}
                        </strong>
                        {note.priority === 'urgent' ? (
                          <span className="badge badge-danger">Urgent</span>
                        ) : null}
                      </div>
                      <div className="muted-caption">
                        {note.subject}
                        {note.due_date ? ` · Due ${note.due_date}` : ''}
                      </div>
                    </div>

                    <div className="flex-row" style={{ gap: '0.35rem' }}>
                      {STATUS_ORDER.map((st) => (
                        <button
                          key={st}
                          type="button"
                          className={`btn btn-sm ${
                            note.status === st
                              ? st === 'done'
                                ? 'btn-sage'
                                : st === 'in_progress'
                                  ? 'btn-primary'
                                  : 'btn-secondary'
                              : 'btn-ghost'
                          }`}
                          onClick={() => setExactStatus(note, st)}
                        >
                          {STATUS_LABELS[st]}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="icon-btn danger"
                        aria-label={`Delete ${note.title}`}
                        onClick={() => handleDeleteNote(note.id)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Per-Subject Scratchpad */}
        <section className="card playful-card">
          <div className="section-header">
            <div className="flex-row">
              <NotebookPen size={18} style={{ color: 'var(--navy)' }} aria-hidden="true" />
              <h2>Subject Scratchpad</h2>
            </div>
            {selectedPadSubject ? <span className="badge badge-primary">{selectedPadSubject}</span> : null}
          </div>

          {knownSubjects.length === 0 ? (
            <p className="muted-caption" style={{ margin: 0 }}>
              Once you create a subject, you&apos;ll get a handy scratchpad here for rough formulas, ideas, and reminders.
            </p>
          ) : (
            <>
              <div className="flex-row" style={{ marginBlockEnd: '0.75rem' }}>
                {knownSubjects.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`btn btn-sm ${selectedPadSubject === s ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => handleSelectPadSubject(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <div className="field" style={{ marginBlockEnd: '0.75rem' }}>
                <label htmlFor="subject-scratchpad">
                  Quick ideas, formulas &amp; reminders for {selectedPadSubject}
                </label>
                <textarea
                  id="subject-scratchpad"
                  rows={8}
                  placeholder={`Jot down reminders or key points for ${selectedPadSubject}...`}
                  value={padDraft}
                  onChange={(e) => {
                    setPadDraft(e.target.value)
                    setPadDirty(true)
                    setPadSavedMsg('')
                  }}
                />
              </div>

              <div className="flex-between">
                <span className="muted-caption" role="status">
                  {padSavedMsg || (padDirty ? 'Unsaved changes' : 'Synced')}
                </span>
                <button type="button" className="btn btn-sage btn-sm" onClick={handleSavePad}>
                  <Save size={15} aria-hidden="true" />
                  <span>Save Scratchpad</span>
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </Layout>
  )
}
