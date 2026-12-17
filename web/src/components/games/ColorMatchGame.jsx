import { Check, Palette, Play, RotateCcw, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { focusApi } from '../../api/endpoints'
import { useCelebration } from '../../context/CelebrationContext'
import { getLocalDateStr } from '../planner/dateUtils'

const COLOR_BANK = [
  { name: 'RED', hex: '#DC2626' },
  { name: 'BLUE', hex: '#2563EB' },
  { name: 'GREEN', hex: '#059669' },
  { name: 'ORANGE', hex: '#EA580C' },
  { name: 'PURPLE', hex: '#7C3AED' },
]

function nextPrompt() {
  const wordObj = COLOR_BANK[Math.floor(Math.random() * COLOR_BANK.length)]
  const shouldMatch = Math.random() < 0.5
  let inkObj = wordObj
  if (!shouldMatch) {
    const others = COLOR_BANK.filter((c) => c.name !== wordObj.name)
    inkObj = others[Math.floor(Math.random() * others.length)]
  }
  return {
    word: wordObj.name,
    inkName: inkObj.name,
    inkHex: inkObj.hex,
    isMatch: wordObj.name === inkObj.name,
  }
}

function getMult(streak) {
  if (streak >= 6) return 3
  if (streak >= 3) return 2
  return 1
}

export default function ColorMatchGame({ bestScore = 0, onGameReward }) {
  const { celebrate } = useCelebration()

  const [phase, setPhase] = useState('idle') // idle | playing | done
  const [secondsLeft, setSecondsLeft] = useState(45)
  const [prompt, setPrompt] = useState(() => nextPrompt())
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [bestStreak, setBestStreak] = useState(0)
  const [answeredCount, setAnsweredCount] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [flash, setFlash] = useState('') // 'good' | 'bad' | ''
  const [summary, setSummary] = useState(null)

  const [localBest, setLocalBest] = useState(() => Number(localStorage.getItem('sb_colormatch_best') || 0))

  const statsRef = useRef({ score: 0, correctCount: 0, answeredCount: 0, bestStreak: 0 })
  useEffect(() => {
    statsRef.current = { score, correctCount, answeredCount, bestStreak }
  }, [score, correctCount, answeredCount, bestStreak])

  const finalizeRound = useCallback(() => {
    const s = statsRef.current
    const accuracy = s.answeredCount > 0 ? Math.round((s.correctCount / s.answeredCount) * 100) : 0
    const xpEarned = Math.min(25, Math.max(5, Math.round(s.score / 25) + 5))
    const nextBest = Math.max(bestScore, localBest, s.score)

    localStorage.setItem('sb_colormatch_best', String(nextBest))
    setLocalBest(nextBest)
    setSummary({
      score: s.score,
      accuracy,
      correctCount: s.correctCount,
      bestStreak: s.bestStreak,
      xpEarned,
    })
    setPhase('done')

    if (s.correctCount > 0) {
      celebrate({ xp: xpEarned, label: `Color Match: ${s.score} pts!` })
      focusApi
        .rewardGame('color_match', s.score, xpEarned, getLocalDateStr())
        .then((res) => onGameReward?.(res))
        .catch(() => {})
    }
  }, [bestScore, localBest, celebrate, onGameReward])

  useEffect(() => {
    if (phase !== 'playing') return undefined
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          finalizeRound()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [phase, finalizeRound])

  const startGame = () => {
    setScore(0)
    setStreak(0)
    setBestStreak(0)
    setAnsweredCount(0)
    setCorrectCount(0)
    setSecondsLeft(45)
    setFlash('')
    setSummary(null)
    setPrompt(nextPrompt())
    setPhase('playing')
  }

  const handleAnswer = useCallback(
    (userSaysMatch) => {
      if (phase !== 'playing') return
      const ok = userSaysMatch === prompt.isMatch
      setAnsweredCount((c) => c + 1)
      if (ok) {
        const nextStreak = streak + 1
        const mult = getMult(nextStreak)
        setScore((s) => s + 10 * mult)
        setStreak(nextStreak)
        setBestStreak((b) => Math.max(b, nextStreak))
        setCorrectCount((c) => c + 1)
        setFlash('good')
      } else {
        setStreak(0)
        setFlash('bad')
      }
      setPrompt(nextPrompt())
    },
    [phase, prompt.isMatch, streak],
  )

  useEffect(() => {
    if (phase !== 'playing') return undefined
    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'y') {
        e.preventDefault()
        handleAnswer(true)
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'n') {
        e.preventDefault()
        handleAnswer(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, handleAnswer])

  const mult = getMult(streak)

  return (
    <div className="mini-game-wrap">
      <div className="flex-between" style={{ marginBlockEnd: '0.9rem' }}>
        <div className="flex-row">
          <span className="badge badge-primary tabular">Time: {secondsLeft}s</span>
          <span className="badge badge-sage tabular">Score: {score}</span>
          <span className={`badge ${mult > 1 ? 'badge-warning combo-pill' : 'badge-neutral'} tabular`}>
            {mult}x Streak ({streak})
          </span>
        </div>
        <span className="badge badge-sage tabular">
          Best: {Math.max(bestScore, localBest, score)}
        </span>
      </div>

      {phase === 'idle' ? (
        <div className="stroop-stage">
          <Palette size={32} style={{ color: 'var(--navy)' }} aria-hidden="true" />
          <h3 style={{ margin: 0 }}>Color Match · 45s Stroop Challenge</h3>
          <p className="muted-caption" style={{ maxInlineSize: '48ch', textAlign: 'center', margin: 0 }}>
            Check fast! Does the <strong>word&apos;s meaning</strong> match its <strong>ink color</strong>? Build consecutive streaks for <strong>2x</strong> and <strong>3x</strong> points!
          </p>
          <button type="button" className="btn btn-primary btn-lg" onClick={startGame}>
            <Play size={17} aria-hidden="true" />
            <span>Start 45s Challenge</span>
          </button>
        </div>
      ) : phase === 'playing' ? (
        <div className={`stroop-stage stroop-${flash || 'neutral'}`}>
          <p className="muted-caption" style={{ margin: 0, fontWeight: 700 }}>
            Does the word meaning match the ink color?
          </p>
          <div className="stroop-word" style={{ color: prompt.inkHex }}>
            {prompt.word}
          </div>
          <div className="flex-row" style={{ gap: '1rem' }}>
            <button
              type="button"
              className="btn btn-danger btn-lg"
              onClick={() => handleAnswer(false)}
            >
              <X size={18} aria-hidden="true" />
              <span>NO (Different)</span>
            </button>
            <button
              type="button"
              className="btn btn-sage btn-lg"
              onClick={() => handleAnswer(true)}
            >
              <Check size={18} aria-hidden="true" />
              <span>YES (Match)</span>
            </button>
          </div>
          <span className="muted-caption" style={{ fontSize: '0.78rem' }}>
            Tip: Press ← / N for No, → / Y for Yes
          </span>
        </div>
      ) : (
        <div className="stroop-stage">
          <div className="flex-row">
            <Sparkles size={22} style={{ color: '#F59E0B' }} aria-hidden="true" />
            <h3 style={{ margin: 0 }}>Round Complete!</h3>
          </div>
          <div className="sprint-summary-grid">
            <div className="garden-tile">
              <strong className="stat-value tabular">{summary?.score || 0}</strong>
              <span className="muted-caption">Final Score</span>
            </div>
            <div className="garden-tile">
              <strong className="stat-value tabular">{summary?.accuracy || 0}%</strong>
              <span className="muted-caption">Accuracy</span>
            </div>
            <div className="garden-tile">
              <strong className="stat-value tabular">{summary?.bestStreak || 0}</strong>
              <span className="muted-caption">Best Streak</span>
            </div>
            <div className="garden-tile">
              <strong className="stat-value tabular">+{summary?.xpEarned || 0} XP</strong>
              <span className="muted-caption">Earned</span>
            </div>
          </div>
          <button type="button" className="btn btn-primary" onClick={startGame}>
            <RotateCcw size={16} aria-hidden="true" />
            <span>Play Again</span>
          </button>
        </div>
      )}
    </div>
  )
}
