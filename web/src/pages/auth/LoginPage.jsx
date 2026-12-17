import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import heroLearningImg from '../../assets/illustrations/hero-learning.jpg'
import LanguageToggle from '../../components/LanguageToggle'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../i18n/LanguageContext'

export default function LoginPage() {
  const { login } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(email, password)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const demoSignIn = async (demoEmail, demoPass) => {
    setError('')
    setSubmitting(true)
    try {
      await login(demoEmail, demoPass)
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
          alt="Students planning their study routine on Study Buddy"
          className="auth-aside-img"
        />

        <div>
          <h2 style={{ fontSize: '1.3rem', lineHeight: 1.35, marginBlockEnd: '0.5rem' }}>
            {t('auth.asideQuote')}
          </h2>
          <p style={{ fontSize: '0.86rem', opacity: 0.85, margin: 0 }}>
            Timetable · Pending Notes · Syllabus Alarm · Pomodoro Garden
          </p>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <div className="flex-between" style={{ marginBlockEnd: '1.25rem' }}>
            <div>
              <h1 style={{ fontSize: '1.55rem', marginBlockEnd: '0.25rem' }}>
                {t('auth.loginTitle')}
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>
                {t('auth.loginSubtitle')}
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
              <label htmlFor="login-email">{t('auth.email')}</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (error) setError('')
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">{t('auth.password')}</label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (error) setError('')
                }}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? t('common.loading') : t('auth.signIn')}
            </button>
          </form>

          <div
            style={{
              marginBlockStart: '1.5rem',
              paddingBlockStart: '1rem',
              borderBlockStart: '1px solid var(--border)',
            }}
          >
            <p
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--text-muted)',
                marginBlockEnd: '0.6rem',
              }}
            >
              {t('auth.demoTitle')}
            </p>
            <div className="form-stack" style={{ gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: 'space-between' }}
                disabled={submitting}
                onClick={() => demoSignIn('ananya@studybuddy.in', 'Student@123')}
              >
                <span>{t('auth.demoStudentCollege')}</span>
                <span className="badge badge-sage">UG / CS</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: 'space-between' }}
                disabled={submitting}
                onClick={() => demoSignIn('arjun@studybuddy.in', 'Student@123')}
              >
                <span>{t('auth.demoStudentExam')}</span>
                <span className="badge badge-warning">Competitive</span>
              </button>
            </div>
          </div>

          <p style={{ marginBlockStart: '1.25rem', marginBlockEnd: 0, fontSize: '0.9rem' }}>
            {t('auth.noAccount')} <Link to="/register">{t('auth.signUp')}</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
