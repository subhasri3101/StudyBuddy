import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import heroLearningImg from '../../assets/illustrations/hero-learning.jpg'
import LanguageToggle from '../../components/LanguageToggle'
import { EDUCATION_TRACKS } from '../../components/planner/dateUtils'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../i18n/LanguageContext'

export default function RegisterPage() {
  const { register } = useAuth()
  const { lang, t } = useLanguage()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    education_level: EDUCATION_TRACKS[1],
    course_goal: '',
    preferred_language: lang,
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await register({
        ...form,
        role: 'student',
      })
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-split">
      <aside className="auth-aside">
        <div>
          <Link to="/" className="wordmark">
            <span className="wordmark-seal" aria-hidden="true">
              SB
            </span>
            <span className="wordmark-text">{t('appName')}</span>
          </Link>
          <p style={{ fontSize: '0.86rem', opacity: 0.88, marginBlockStart: '0.45rem' }}>
            {t('tagline')}
          </p>
        </div>

        <img
          src={heroLearningImg}
          alt="Students organizing study goals on Study Buddy"
          className="auth-aside-img"
        />

        <div>
          <h2 style={{ fontSize: '1.3rem', lineHeight: 1.35, marginBlockEnd: '0.5rem' }}>
            {t('auth.asideQuote')}
          </h2>
          <p style={{ fontSize: '0.86rem', opacity: 0.85, margin: 0 }}>
            School · College UG/PG · Competitive Exams · Self-Learners
          </p>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="flex-between" style={{ marginBlockEnd: '1.15rem' }}>
            <div>
              <h1 style={{ fontSize: '1.5rem', marginBlockEnd: '0.25rem' }}>
                {t('auth.registerTitle')}
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>
                {t('auth.registerSubtitle')}
              </p>
            </div>
            <LanguageToggle />
          </div>

          {error ? (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          ) : null}

          <form className="form-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="reg-name">{t('auth.name')}</label>
              <input
                id="reg-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="reg-email">{t('auth.email')}</label>
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="reg-password">{t('auth.password')}</label>
              <input
                id="reg-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={6}
                required
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="reg-track">{t('auth.educationLevel')}</label>
              <select
                id="reg-track"
                name="education_level"
                value={form.education_level}
                onChange={(e) => setForm((f) => ({ ...f, education_level: e.target.value }))}
              >
                {EDUCATION_TRACKS.map((track) => (
                  <option key={track} value={track}>
                    {track}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="reg-goal">{t('auth.courseGoal')}</label>
              <input
                id="reg-goal"
                name="course_goal"
                type="text"
                placeholder="e.g., B.Sc Computer Science, Class 12 Bio, GATE 2027"
                value={form.course_goal}
                onChange={(e) => setForm((f) => ({ ...f, course_goal: e.target.value }))}
              />
            </div>

            <div className="field">
              <label htmlFor="reg-lang">{t('auth.language')}</label>
              <select
                id="reg-lang"
                name="preferred_language"
                value={form.preferred_language}
                onChange={(e) => setForm((f) => ({ ...f, preferred_language: e.target.value }))}
              >
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? t('common.loading') : t('auth.signUp')}
            </button>
          </form>

          <p style={{ marginBlockStart: '1.25rem', marginBlockEnd: 0, fontSize: '0.9rem' }}>
            {t('auth.haveAccount')} <Link to="/login">{t('auth.signIn')}</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
