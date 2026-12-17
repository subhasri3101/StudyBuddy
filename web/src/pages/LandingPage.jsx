import { ArrowRight, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import heroLearningImg from '../assets/illustrations/hero-learning.jpg'
import LanguageToggle from '../components/LanguageToggle'
import { SUBJECT_PALETTE, SubjectIllustration } from '../components/illustrations/SubjectArt'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../i18n/LanguageContext'

const TRACK_CARDS = [
  { code: 'MATH', en: 'School (Class 1–12)', ta: 'பள்ளி (வகுப்பு 1–12)', tag: 'Foundation' },
  { code: 'ENG', en: 'College / University (UG / PG)', ta: 'கல்லூரி / பல்கலைக்கழகம்', tag: 'Semesters' },
  { code: 'SCI', en: 'Competitive Exams (NEET / JEE / UPSC)', ta: 'போட்டித் தேர்வுகள்', tag: 'Timed Drills' },
  { code: 'SOC', en: 'Self-Learner / Skill Course', ta: 'சுய கற்றல் & திறன்', tag: 'Flexible' },
]

export default function LandingPage() {
  const { user } = useAuth()
  const { t, pickText } = useLanguage()

  const dashboardPath = user ? '/dashboard' : '/login'

  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-container landing-nav">
          <Link to="/" className="wordmark">
            <span className="wordmark-seal" aria-hidden="true">
              SB
            </span>
            <span className="wordmark-text">{t('appName')}</span>
          </Link>

          <nav className="flex-row" aria-label="Landing navigation">
            <LanguageToggle />
            {user ? (
              <Link to={dashboardPath} className="btn btn-primary btn-sm">
                <span>{t('landing.goDashboard')}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  {t('auth.signIn')}
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  {t('landing.getStarted')}
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="landing-container">
        <section className="landing-hero">
          <div>
            <span className="eyebrow">
              <Sparkles size={14} aria-hidden="true" />
              <span>{t('landing.eyebrow')}</span>
            </span>
            <h1 className="hero-title">{t('landing.heroTitle')}</h1>
            <p className="hero-lead">{t('landing.heroSubtitle')}</p>
            <div className="flex-row">
              {user ? (
                <Link to={dashboardPath} className="btn btn-primary">
                  <span>{t('landing.goDashboard')}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="btn btn-primary">
                    <span>{t('landing.getStarted')}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link to="/login" className="btn btn-secondary">
                    {t('auth.signIn')}
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="hero-art-card">
            <img
              src={heroLearningImg}
              alt="Students organizing study goals and focus sessions"
              className="hero-art-img"
            />
          </div>
        </section>

        <section aria-label={t('landing.curriculumTitle')} style={{ marginBlockEnd: '1rem' }}>
          <div className="section-header" style={{ borderBlockEnd: 0, marginBlockEnd: '0.5rem' }}>
            <h2>{t('landing.curriculumTitle')}</h2>
            <span className="badge badge-primary">Study Planner · Syllabus Alarms</span>
          </div>
          <div className="landing-subjects-strip">
            {TRACK_CARDS.map((row) => {
              const pal = SUBJECT_PALETTE[row.code]
              return (
                <div
                  key={row.en}
                  className="subject-quest-card"
                  style={{ background: pal.bg, borderColor: pal.border }}
                >
                  <div className="flex-between">
                    <SubjectIllustration code={row.code} size={46} />
                    <span className="badge badge-neutral">{row.tag}</span>
                  </div>
                  <strong style={{ fontSize: '1rem', color: 'var(--text-strong)' }}>
                    {pickText(row.en, row.ta)}
                  </strong>
                </div>
              )
            })}
          </div>
        </section>

        <section className="landing-pillars" aria-label="Core capabilities">
          <div className="pillar-card">
            <div className="pillar-num">01</div>
            <h2 style={{ fontSize: '1.15rem' }}>{t('landing.pillar1Title')}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.94rem', margin: 0 }}>
              {t('landing.pillar1Body')}
            </p>
          </div>
          <div className="pillar-card">
            <div className="pillar-num" style={{ background: 'var(--sage-soft)', color: 'var(--success)' }}>
              02
            </div>
            <h2 style={{ fontSize: '1.15rem' }}>{t('landing.pillar2Title')}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.94rem', margin: 0 }}>
              {t('landing.pillar2Body')}
            </p>
          </div>
          <div className="pillar-card">
            <div className="pillar-num" style={{ background: 'var(--amber-soft)', color: 'var(--warning)' }}>
              03
            </div>
            <h2 style={{ fontSize: '1.15rem' }}>{t('landing.pillar3Title')}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.94rem', margin: 0 }}>
              {t('landing.pillar3Body')}
            </p>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container flex-between">
          <span>
            {t('appName')} · {t('tagline')}
          </span>
          <span>English &amp; தமிழ்</span>
        </div>
      </footer>
    </div>
  )
}
