import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useSubjects } from '../../context/SubjectsContext'
import { SLOT_COLOR_PALETTE, SUBJECT_EMOJI_CHOICES } from './dateUtils'

export default function QuickSubjectControl({
  id = 'subject-select',
  label = 'Subject',
  value,
  onChange,
  disabled = false,
  required = true,
}) {
  const { subjects, addSubject } = useSubjects()
  const [openAdd, setOpenAdd] = useState(false)
  const [name, setName] = useState('')
  const [color, setColor] = useState(SLOT_COLOR_PALETTE[0].value)
  const [icon, setIcon] = useState('📚')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const handleQuickCreate = async () => {
    const trimmed = name.trim()
    if (!trimmed) {
      setErr('Enter a subject name.')
      return
    }
    setSaving(true)
    setErr('')
    try {
      const created = await addSubject({ name: trimmed, color, icon })
      onChange?.(created.name, created)
      setName('')
      setOpenAdd(false)
    } catch (e) {
      setErr(e.message || 'Could not add subject.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="field">
      <div className="flex-between" style={{ gap: '0.4rem' }}>
        <label htmlFor={id}>{label}</label>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ minBlockSize: '26px', padding: '0.1rem 0.5rem', fontSize: '0.76rem' }}
          disabled={disabled}
          onClick={() => {
            setOpenAdd((o) => !o)
            setErr('')
          }}
        >
          {openAdd ? <X size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
          <span>{openAdd ? 'Close' : 'Quick Add Subject'}</span>
        </button>
      </div>

      <select
        id={id}
        required={required}
        disabled={disabled}
        value={value}
        onChange={(e) => {
          const picked = subjects.find((s) => s.name === e.target.value)
          onChange?.(e.target.value, picked)
        }}
      >
        {subjects.length === 0 ? (
          <option value="">No subjects yet — click + Quick Add Subject</option>
        ) : (
          <>
            <option value="">Select one of your subjects...</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.name}>
                {s.icon} {s.name}
              </option>
            ))}
          </>
        )}
      </select>

      {openAdd ? (
        <div className="quick-subject-drawer">
          {err ? (
            <div className="alert alert-error" style={{ padding: '0.45rem 0.7rem', marginBlockEnd: '0.5rem' }}>
              {err}
            </div>
          ) : null}
          <div className="flex-row" style={{ gap: '0.5rem' }}>
            <input
              type="text"
              placeholder="New subject name (e.g. Calculus, Biology)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{ flex: '1 1 160px', minBlockSize: '38px' }}
            />
            <button
              type="button"
              className="btn btn-sage btn-sm"
              disabled={saving}
              onClick={handleQuickCreate}
            >
              {saving ? 'Adding...' : 'Save Subject'}
            </button>
          </div>
          <div className="flex-between" style={{ marginBlockStart: '0.55rem' }}>
            <div className="flex-row" style={{ gap: '0.3rem' }}>
              {SUBJECT_EMOJI_CHOICES.slice(0, 8).map((em) => (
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
            <div className="flex-row" style={{ gap: '0.3rem' }}>
              {SLOT_COLOR_PALETTE.slice(0, 6).map((c) => (
                <button
                  key={c.value}
                  type="button"
                  aria-label={c.label}
                  className={`color-swatch ${color === c.value ? 'active' : ''}`}
                  style={{ background: c.value, inlineSize: '20px', blockSize: '20px' }}
                  onClick={() => setColor(c.value)}
                />
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
