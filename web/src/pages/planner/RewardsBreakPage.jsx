import { Flame, Gamepad2, Grid3x3, Hash, Lock, Palette, Pause, Play, Radio, RotateCcw, Timer, Trophy, Unlock } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { focusApi } from '../../api/endpoints'
import ColorMatchGame from '../../components/games/ColorMatchGame'
import MiniSudokuGame from '../../components/games/MiniSudokuGame'
import PatternEchoGame from '../../components/games/PatternEchoGame'
import Quick2048Game from '../../components/games/Quick2048Game'
import { BadgeCrest } from '../../components/illustrations/SubjectArt'
import Layout from '../../components/Layout'
import { getLocalDateStr, getLocalDayName, getLocalTimeStr } from '../../components/planner/dateUtils'

const GAME_CARDS = [
  {
    id: '2048',
    title: '2048 Puzzle',
    description: 'Slide and merge matching numbers to hit the 2048 tile.',
    difficulty: 'Logic · Classic',
    badgeClass: 'badge-primary',
    icon: Hash,
    accent: '#2563EB',
    localKey: 'sb_2048_best',
  },
  {
    id: 'mini_sudoku',
    title: 'Mini Sudoku',
    description: 'Fill 4×4 or 6×6 grids without repeating digits in rows or boxes.',
    difficulty: '4×4 / 6×6 · +25 XP',
    badgeClass: 'badge-sage',
    icon: Grid3x3,
    accent: '#059669',
    localKey: 'sb_sudoku_best',
  },
  {
    id: 'color_match',
    title: 'Color Match',
    description: 'Beat the 45s Stroop timer by checking if ink matches the word.',
    difficulty: 'Speed · 2x/3x Combo',
    badgeClass: 'badge-warning',
    icon: Palette,
    accent: '#D97706',
    localKey: 'sb_colormatch_best',
  },
  {
    id: 'pattern_echo',
    title: 'Pattern Echo',
    description: 'Follow the glowing sound-and-light pattern as rounds speed up.',
    difficulty: 'Memory · 4/6 Tiles',
    badgeClass: 'badge-neutral',
    icon: Radio,
    accent: '#7C3AED',
    localKey: 'sb_echo_best',
  },
]

export default function RewardsBreakPage() {
  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeGame, setActiveGame] = useState('2048')

  const [breakSeconds, setBreakSeconds] = useState(5 * 60)
  const [breakRunning, setBreakRunning] = useState(false)

  const loadOverview = useCallback(async () => {
    try {
      const res = await focusApi.overview({
        today: getLocalDateStr(),
        local_day: getLocalDayName(),
        local_time: getLocalTimeStr(),
      })
      setOverview(res)
      setError('')
    } catch (err) {
      setError(err.message || 'Could not load focus rewards.')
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
      .then((res) => {
        if (active) {
          setOverview(res)
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load focus rewards.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!breakRunning) return undefined
    const timer = setInterval(() => {
      setBreakSeconds((prev) => {
        if (prev <= 1) {
          setBreakRunning(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [breakRunning])

  const handle2048Best = useCallback(
    async (gameId, score) => {
      try {
        await focusApi.submitHighScore(gameId, score)
        await loadOverview()
      } catch {
        // Non-blocking highscore sync
      }
    },
    [loadOverview],
  )

  const profile = overview?.profile
  const badges = overview?.badges || []
  const unlocked = Boolean(overview?.break_zone_unlocked)
  const highScores = overview?.game_high_scores || {}

  const breakMins = String(Math.floor(breakSeconds / 60)).padStart(2, '0')
  const breakSecs = String(breakSeconds % 60).padStart(2, '0')

  const getBestScore = (card) => {
    const serverBest = Number(highScores[card.id] || 0)
    const lsBest = Number(localStorage.getItem(card.localKey) || 0)
    return Math.max(serverBest, Number.isFinite(lsBest) ? lsBest : 0)
  }

  return (
    <Layout title="Games & Focus Rewards">
      {error ? (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      ) : null}

      {loading && !overview ? (
        <div className="card playful-card">
          <p>Loading XP progression and Break Zone...</p>
        </div>
      ) : (
        <>
          {/* XP, Level Roadmap & Streaks */}
          <section className="card playful-card" style={{ marginBlockEnd: '1.5rem' }}>
            <div className="section-header">
              <div className="flex-row">
                <Trophy size={20} style={{ color: 'var(--amber)' }} aria-hidden="true" />
                <h2>XP, Levels &amp; Study Streak</h2>
              </div>
              <div className="streak-chip streak-flame-glow">
                <Flame size={16} aria-hidden="true" />
                <span className="tabular">{profile?.current_streak || 0} Day Streak</span>
                <span style={{ opacity: 0.75 }}>(Best: {profile?.longest_streak || 0})</span>
              </div>
            </div>

            <div className="grid-two" style={{ marginBlockEnd: '1rem' }}>
              <div>
                <div className="flex-between" style={{ marginBlockEnd: '0.4rem' }}>
                  <strong style={{ fontSize: '1.1rem', color: 'var(--text-strong)' }}>
                    {profile?.level_name || 'Rookie'} · <span className="tabular">{profile?.xp_total || 0} XP</span>
                  </strong>
                  <span className="muted-caption">
                    {profile?.next_level_name
                      ? `${profile.next_level_xp - profile.xp_total} XP to ${profile.next_level_name}`
                      : 'Max Level Reached'}
                  </span>
                </div>
                <progress
                  className="sb-progress sage"
                  value={profile?.progress_percent ?? 0}
                  max={100}
                  aria-label="Level XP progress"
                />

                <div className="tier-roadmap">
                  {(profile?.tiers || []).map((tier) => {
                    const reached = (profile?.xp_total || 0) >= tier.min_xp
                    return (
                      <div key={tier.name} className={`tier-pill ${reached ? 'reached' : ''}`}>
                        <strong>{tier.name}</strong>
                        <span className="tabular">{tier.min_xp}+ XP</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="xp-rules-box">
                <strong style={{ fontSize: '0.9rem' }}>How to Earn XP Today</strong>
                <ul className="xp-rules-list">
                  <li>
                    <span>Complete a pending note</span>
                    <span className="badge badge-sage">+10 XP</span>
                  </li>
                  <li>
                    <span>Finish a Study Plan task</span>
                    <span className="badge badge-primary">+20 XP</span>
                  </li>
                  <li>
                    <span>Finish all tasks for a day</span>
                    <span className="badge badge-warning">+50 XP Bonus</span>
                  </li>
                  <li>
                    <span>Complete a Pomodoro Focus Timer</span>
                    <span className="badge badge-sage">+25 XP + Plant</span>
                  </li>
                </ul>
              </div>
            </div>
          </section>

          {/* Badges Shelf */}
          <section className="card playful-card" style={{ marginBlockEnd: '1.5rem' }}>
            <div className="section-header">
              <h2>Focus &amp; Study Badges</h2>
              <span className="badge badge-neutral tabular">
                {badges.filter((b) => b.unlocked).length}/{badges.length} Unlocked
              </span>
            </div>
            <div className="badge-shelf">
              {badges.map((b) => (
                <div key={b.code} className={`badge-tile ${b.unlocked ? 'unlocked' : 'locked'}`}>
                  <BadgeCrest unlocked={b.unlocked} size={48} />
                  <strong style={{ fontSize: '0.9rem', color: 'var(--text-strong)' }}>{b.title_en}</strong>
                  <p className="muted-caption" style={{ fontSize: '0.78rem', margin: 0 }}>
                    {b.desc_en}
                  </p>
                  <span className={`badge ${b.unlocked ? 'badge-success' : 'badge-neutral'}`}>
                    {b.unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Break Zone Gate + 4 Mind Games */}
          <section className="card playful-card" aria-label="Break Zone Mind Games">
            <div className="section-header">
              <div className="flex-row">
                <Gamepad2 size={20} style={{ color: 'var(--navy)' }} aria-hidden="true" />
                <div>
                  <h2>Break Zone · Brain Refresh Games</h2>
                  <p className="muted-caption" style={{ margin: 0 }}>
                    Recharge with 2048, Mini Sudoku, Color Match, and Pattern Echo after finishing a study win today.
                  </p>
                </div>
              </div>
              <span className={`badge ${unlocked ? 'badge-success' : 'badge-warning'}`}>
                {unlocked ? <Unlock size={13} aria-hidden="true" /> : <Lock size={13} aria-hidden="true" />}
                <span>{unlocked ? 'Unlocked for Today' : 'Locked Today'}</span>
              </span>
            </div>

            {!unlocked ? (
              <div className="break-locked-panel">
                <Lock size={34} style={{ color: 'var(--warning)' }} aria-hidden="true" />
                <h3 style={{ margin: 0 }}>Break Zone is Locked Until Your First Focus Win Today</h3>
                <p className="muted-caption" style={{ maxInlineSize: '54ch', textAlign: 'center', margin: 0 }}>
                  Mark at least <strong>1 note</strong> or <strong>1 study-plan task</strong> as Done today, or complete{' '}
                  <strong>1 Pomodoro timer</strong> to unlock all 4 brain games!
                </p>
                <div className="flex-row">
                  <Link to="/notes" className="btn btn-primary btn-sm">
                    Go to Notes
                  </Link>
                  <Link to="/study-plan" className="btn btn-secondary btn-sm">
                    Open Study Plan
                  </Link>
                  <Link to="/dashboard" className="btn btn-sage btn-sm">
                    Start Pomodoro Timer
                  </Link>
                </div>
              </div>
            ) : (
              <div>
                {/* Gentle 5-Minute Break Countdown */}
                <div className="break-timer-bar">
                  <div className="flex-row">
                    <Timer size={18} style={{ color: 'var(--success)' }} aria-hidden="true" />
                    <div>
                      <strong>5-Minute Break Countdown: </strong>
                      <span className="tabular" style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                        {breakMins}:{breakSecs}
                      </span>
                      {breakSeconds === 0 ? (
                        <span className="muted-caption" style={{ marginInlineStart: '0.5rem' }}>
                          Break finished — ready for another focus block!
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex-row">
                    {breakSeconds > 0 ? (
                      <button
                        type="button"
                        className="btn btn-sage btn-sm"
                        onClick={() => setBreakRunning((r) => !r)}
                      >
                        {breakRunning ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                        <span>{breakRunning ? 'Pause Break' : 'Start 5m Break'}</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setBreakRunning(false)
                        setBreakSeconds(5 * 60)
                      }}
                    >
                      <RotateCcw size={14} aria-hidden="true" />
                      <span>Reset 5:00</span>
                    </button>
                  </div>
                </div>

                {/* 4 Big Animated Game Picker Cards */}
                <div className="game-picker-grid" role="tablist" aria-label="Choose a brain game">
                  {GAME_CARDS.map((card) => {
                    const Icon = card.icon
                    const isSelected = activeGame === card.id
                    const best = getBestScore(card)
                    return (
                      <button
                        key={card.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        className={`game-picker-card ${isSelected ? 'active' : ''}`}
                        onClick={() => setActiveGame(card.id)}
                      >
                        <div className="flex-between">
                          <span
                            className="action-icon-pill"
                            style={{ background: `${card.accent}18`, color: card.accent }}
                          >
                            <Icon size={21} aria-hidden="true" />
                          </span>
                          <span className={`badge ${card.badgeClass}`}>{card.difficulty}</span>
                        </div>
                        <strong style={{ fontSize: '1.05rem', color: 'var(--text-strong)' }}>
                          {card.title}
                        </strong>
                        <p className="muted-caption" style={{ fontSize: '0.8rem', margin: 0, textAlign: 'start' }}>
                          {card.description}
                        </p>
                        <div className="flex-between" style={{ marginBlockStart: 'auto', paddingBlockStart: '0.35rem' }}>
                          <span className="badge badge-sage tabular">
                            Best: {best}{card.id === 'pattern_echo' && best > 0 ? ' rnds' : ''}
                          </span>
                          <span style={{ fontSize: '0.78rem', fontWeight: 800, color: card.accent }}>
                            {isSelected ? 'Playing Now' : 'Play →'}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>

                {/* Active Mind Game Arena */}
                {activeGame === '2048' ? (
                  <Quick2048Game
                    bestScore={highScores['2048'] || 0}
                    onGameFinish={handle2048Best}
                  />
                ) : null}
                {activeGame === 'mini_sudoku' ? (
                  <MiniSudokuGame
                    bestScore={highScores.mini_sudoku || 0}
                    onGameReward={loadOverview}
                  />
                ) : null}
                {activeGame === 'color_match' ? (
                  <ColorMatchGame
                    bestScore={highScores.color_match || 0}
                    onGameReward={loadOverview}
                  />
                ) : null}
                {activeGame === 'pattern_echo' ? (
                  <PatternEchoGame
                    bestScore={highScores.pattern_echo || 0}
                    onGameReward={loadOverview}
                  />
                ) : null}
              </div>
            )}
          </section>
        </>
      )}
    </Layout>
  )
}
