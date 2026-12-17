export function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getLocalTimeStr(date = new Date()) {
  const h = String(date.getHours()).padStart(2, '0')
  const m = String(date.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function getLocalDayName(date = new Date()) {
  return WEEKDAYS[date.getDay()]
}

export const EDUCATION_TRACKS = [
  'School (Class 1–12)',
  'College / University (UG / PG)',
  'Competitive Exams (NEET / JEE / UPSC / etc.)',
  'Self-Learner / Skill Course',
]

export const SLOT_COLOR_PALETTE = [
  { label: 'Sky Blue', value: '#2563EB' },
  { label: 'Mint Green', value: '#059669' },
  { label: 'Warm Amber', value: '#D97706' },
  { label: 'Lavender', value: '#7C3AED' },
  { label: 'Coral Rose', value: '#E11D48' },
  { label: 'Teal', value: '#0891B2' },
  { label: 'Indigo', value: '#4F46E5' },
  { label: 'Sunset', value: '#EA580C' },
]

export const SUBJECT_EMOJI_CHOICES = [
  '📚',
  '🧮',
  '🧬',
  '💻',
  '🎨',
  '🌍',
  '⚡',
  '📝',
  '🎵',
  '🏛️',
  '🔬',
  '🚀',
]
