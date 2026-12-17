import {
  AlarmClock,
  BellOff,
  BookOpen,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  Gamepad2,
  Home,
  LogOut,
  Menu,
  Pause,
  Play,
  User,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { formatCountdown, useSyllabusAlarm } from '../context/SyllabusAlarmContext'
import { useLanguage } from '../i18n/LanguageContext'
import { StudentAvatar } from './illustrations/Avatars'
import LanguageToggle from './LanguageToggle'

export default function Layout({ title, children }) {
  const { user, logout } = useAuth()
  const { t } = useLanguage()
  const location = useLocation()

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sb_sidebar_collapsed') === '1')
  const [mobileOpen, setMobileOpen] = useState(false)

  const { activeEntry, running, alarmRinging, startTaskTimer, pauseTaskTimer, stopAlarmOnly } =
    useSyllabusAlarm()

  useEffect(() => {
    if (!mobileOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  const toggleDesktopCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev
      localStorage.setItem('sb_sidebar_collapsed', next ? '1' : '0')
      return next
    })
  }

  const handleHamburgerClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      setMobileOpen((o) => !o)
    } else {
      toggleDesktopCollapse()
    }
  }

  const plannerLinks = [
    { to: '/dashboard', label: t('nav.dashboard'), icon: Home },
    { to: '/subjects', label: t('nav.subjects'), icon: BookOpen },
    { to: '/timetable', label: t('nav.timetable'), icon: CalendarDays },
    { to: '/notes', label: t('nav.notes'), icon: CheckSquare },
    { to: '/study-plan', label: t('nav.studyPlan'), icon: CalendarRange },
    { to: '/rewards', label: t('nav.rewards'), icon: Gamepad2 },
    { to: '/profile', label: t('nav.profile'), icon: User },
  ]

  return (
    <div className={`app-shell student-theme ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Mobile Backdrop Overlay */}
      {mobileOpen ? (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`} aria-label="Sidebar">
        <div className="brand-row">
          <div className="brand-box">
            <Link
              to="/dashboard"
              className="wordmark"
              title={t('appName')}
              onClick={() => setMobileOpen(false)}
            >
              <span className="wordmark-seal" aria-hidden="true">
                SB
              </span>
              <span className="wordmark-text">{t('appName')}</span>
            </Link>
            <p className="brand-sub">{t('tagline')}</p>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm sidebar-toggle-btn"
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={handleHamburgerClick}
          >
            {mobileOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>

        <div className="sidebar-collapsible">
          <nav aria-label="Primary">
            <ul className="nav-list">
              {plannerLinks.map((item) => {
                const Icon = item.icon
                const isCurrent = location.pathname.startsWith(item.to)
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="nav-link nav-link-big"
                      aria-current={isCurrent ? 'page' : undefined}
                      aria-label={item.label}
                      title={item.label}
                      onClick={() => setMobileOpen(false)}
                    >
                      <span className="nav-icon-pill" aria-hidden="true">
                        <Icon size={19} strokeWidth={2.2} />
                      </span>
                      <span className="nav-label">{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className="sidebar-footer">
            <Link
              to="/profile"
              className="user-pill user-pill-link"
              onClick={() => setMobileOpen(false)}
              title={`${user?.name || 'Profile'} — Open Profile & Avatar Settings`}
            >
              <StudentAvatar
                avatarId={user?.avatar_id}
                avatarDataUrl={user?.avatar_data_url}
                size={38}
                alt={user?.name}
              />
              <div className="user-pill-info">
                <div className="user-pill-name">{user?.name}</div>
                <div className="user-pill-meta">
                  {user?.course_goal || user?.education_level || 'Student Learner'}
                </div>
              </div>
            </Link>

            <button
              type="button"
              className="btn btn-secondary btn-sm sidebar-logout-btn"
              title={t('nav.logout')}
              aria-label={t('nav.logout')}
              onClick={logout}
            >
              <LogOut size={15} strokeWidth={2} aria-hidden="true" />
              <span className="nav-label">{t('nav.logout')}</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="flex-row" style={{ gap: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm topbar-menu-btn"
              aria-expanded={mobileOpen}
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <h1 className="topbar-title">{title}</h1>
          </div>

          <div className="flex-row">
            {activeEntry ? (
              <div className={`topbar-timer-pill ${alarmRinging ? 'ringing' : ''}`}>
                <AlarmClock size={15} className={alarmRinging ? 'alarm-bell-pulse' : ''} aria-hidden="true" />
                <span className="topbar-timer-label">
                  {activeEntry.task.chapter || activeEntry.task.subject}:
                </span>
                <strong className="tabular">{formatCountdown(activeEntry.secondsLeft)}</strong>
                {alarmRinging ? (
                  <button type="button" className="btn btn-danger btn-sm" onClick={stopAlarmOnly}>
                    <BellOff size={13} aria-hidden="true" />
                    <span>Stop Alarm</span>
                  </button>
                ) : running ? (
                  <button type="button" className="icon-btn" aria-label="Pause chapter timer" onClick={pauseTaskTimer}>
                    <Pause size={13} aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Resume chapter timer"
                    onClick={() => startTaskTimer(activeEntry.task, activeEntry.limitMinutes)}
                  >
                    <Play size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : null}

            <Link to="/profile" className="topbar-user-chip" title="Profile & Avatar Settings">
              <StudentAvatar
                avatarId={user?.avatar_id}
                avatarDataUrl={user?.avatar_data_url}
                size={32}
                alt={user?.name}
              />
              <span className="topbar-user-name">{user?.name}</span>
            </Link>

            <LanguageToggle />
          </div>
        </header>
        <main className="page-content">{children}</main>
      </div>
    </div>
  )
}
