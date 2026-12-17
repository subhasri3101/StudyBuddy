import { BookMarked, Edit2, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../../components/Layout'
import StudyMascot from '../../components/planner/StudyMascot'
import { SLOT_COLOR_PALETTE, SUBJECT_EMOJI_CHOICES } from '../../components/planner/dateUtils'
import { useSubjects } from '../../context/SubjectsContext'

export default function SubjectsPage() {
  const { subjects, addSubject, updateSubject, removeSubject } = useSubjects()

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [name, setName] = useState('')
  const [color, setColor] = useState(SLOT_COLOR_PALETTE[0].value)
  const [icon, setIcon] = useState('📚')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const openAdd = () => {
    setEditingId(null)
    setName('')
    setColor(SLOT_COLOR_PALETTE[subjects.length % SLOT_COLOR_PALETTE.length].value)
    setIcon(SUBJECT_EMOJI_CHOICES[subjects.length % SUBJECT_EMOJI_CHOICES.length])
    setFormOpen(true)
    setError('')
  }

  const openEdit = (subj) => {
    setEditingId(subj.id)
    setName(subj.name)
    setColor(subj.color || '#2563EB')
    setIcon(subj.icon || '📚')
    setFormOpen(true)
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Please enter a subject name.')
      return
    }
    setSaving(true)
    setError('')
    setToast('')
    try {
      if (editingId) {
        await updateSubject(editingId, { name: trimmed, color, icon })
        setToast(`Updated "${trimmed}"!`)
      } else {
        await addSubject({ name: trimmed, color, icon })
        setToast(`Added "${trimmed}" to your subjects!`)
      }
      setFormOpen(false)
      setEditingId(null)
      setName('')
    } catch (err) {
      setError(err.message || 'Could not save subject.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (subj) => {
    setError('')
    try {
      await removeSubject(subj.id)
      setToast(`Removed "${subj.name}".`)
    } catch (err) {
      setError(err.message || 'Could not remove subject.')
    }
  }

  return (
    <Layout title="My Subjects">
      <div className="flex-between" style={{ marginBlockEnd: '1.25rem' }}>
        <p className="muted-caption" style={{ margin: 0 }}>
          Step 1: Add the exact courses, exams, or skills you want to study. Everything else adapts to your list!
        </p>
        <button type="button" className="btn btn-primary" onClick={openAdd}>
          <Plus size={17} aria-hidden="true" />
          <span>Add Subject</span>
        </button>
      </div>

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

      {formOpen ? (
        <section className="card playful-card" style={{ marginBlockEnd: '1.5rem' }} aria-label="Subject form">
          <div className="section-header">
            <h2>{editingId ? 'Edit Subject' : 'Create Custom Subject'}</h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFormOpen(false)}>
              Close
            </button>
          </div>
          <form className="form-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="subj-name-input">Subject / Course / Skill Name</label>
              <input
                id="subj-name-input"
                type="text"
                required
                placeholder="e.g., Data Structures, Human Anatomy, Watercolor Sketching"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="form-grid">
              <div className="field">
                <label>Pick an Emoji Icon</label>
                <div className="flex-row" style={{ gap: '0.4rem' }}>
                  {SUBJECT_EMOJI_CHOICES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      className={`emoji-chip ${icon === em ? 'active' : ''}`}
                      onClick={() => setIcon(em)}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Pick a Color Theme</label>
                <div className="flex-row" style={{ gap: '0.45rem', paddingBlockStart: '0.35rem' }}>
                  {SLOT_COLOR_PALETTE.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      aria-label={c.label}
                      className={`color-swatch ${color === c.value ? 'active' : ''}`}
                      style={{ background: c.value }}
                      onClick={() => setColor(c.value)}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex-row">
              <button type="submit" className="btn btn-sage" disabled={saving}>
                <Sparkles size={16} aria-hidden="true" />
                <span>{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Save Subject'}</span>
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {subjects.length === 0 ? (
        <section className="card playful-card empty-state-hero">
          <StudyMascot mood="wave" size={120} />
          <h2 style={{ margin: 0, fontSize: '1.45rem' }}>No Subjects Added Yet!</h2>
          <p className="muted-caption" style={{ maxInlineSize: '48ch', textAlign: 'center', margin: 0 }}>
            StudyBuddy stays 100% tailored to you. Add your first subject, course module, or skill to unlock your Timetable, Notes, and Smart Study Plan.
          </p>
          <button type="button" className="btn btn-primary btn-lg" onClick={openAdd}>
            <Plus size={19} aria-hidden="true" />
            <span>+ Add My First Subject</span>
          </button>
        </section>
      ) : (
        <div className="subject-cards-grid">
          {subjects.map((subj) => (
            <article
              key={subj.id}
              className="card playful-card custom-subject-card"
              style={{ borderTop: `5px solid ${subj.color || '#2563EB'}` }}
            >
              <div className="flex-between">
                <div className="flex-row">
                  <span
                    className="subject-emoji-badge"
                    style={{ background: `${subj.color || '#2563EB'}18`, borderColor: `${subj.color || '#2563EB'}40` }}
                  >
                    {subj.icon || '📚'}
                  </span>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{subj.name}</h3>
                    <span className="muted-caption" style={{ fontSize: '0.78rem' }}>
                      <BookMarked size={12} aria-hidden="true" style={{ verticalAlign: 'middle' }} /> Custom Subject
                    </span>
                  </div>
                </div>

                <div className="flex-row" style={{ gap: '0.3rem' }}>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Edit ${subj.name}`}
                    onClick={() => openEdit(subj)}
                  >
                    <Edit2 size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Delete ${subj.name}`}
                    onClick={() => handleDelete(subj)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex-row" style={{ marginBlockStart: '0.9rem' }}>
                <Link to="/notes" className="btn btn-secondary btn-sm">
                  Add Note
                </Link>
                <Link to="/timetable" className="btn btn-secondary btn-sm">
                  Schedule
                </Link>
                <Link to="/study-plan" className="btn btn-ghost btn-sm">
                  Study Plan
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </Layout>
  )
}
