import { Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { focusApi } from '../../api/endpoints'
import { useAuth } from '../../context/AuthContext'
import { useCelebration } from '../../context/CelebrationContext'
import StudyMascot from '../planner/StudyMascot'
import { getLocalDateStr } from '../planner/dateUtils'

const ECHO_TILES = [
  { id: 0, label: 'Sky', color: '#2563EB', glow: '#93C5FD', freq: 523.25 },
  { id: 1, label: 'Mint', color: '#059669', glow: '#6EE7B7', freq: 659.25 },
  { id: 2, label: 'Amber', color: '#D97706', glow: '#FDE68A', freq: 783.99 },
  { id: 3, label: 'Rose', color: '#E11D48', glow: '#FDA4AF', freq: 880.0 },
  { id: 4, label: 'Violet', color: '#7C3AED', glow: '#C4B5FD', freq: 587.33 },
  { id: 5, label: 'Teal', color: '#0891B2', glow: '#67E8F9', freq: 987.77 },
]

let echoAudioCtx = null

function playNote(freq, muted, duration = 0.22) {
  if (muted || typeof window === 'undefined') return
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return
  if (!echoAudioCtx) echoAudioCtx = new Ctx()
  if (echoAudioCtx.state === 'suspended') echoAudioCtx.resume().catch(() => {})

  const osc = echoAudioCtx.createOscillator()
  const gain = echoAudioCtx.createGain()
  const now = echoAudioCtx.currentTime
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, now)
  gain.gain.setValueAtTime(0.001, now)
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
  osc.connect(gain)
  gain.connect(echoAudioCtx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.03)
}

export default function PatternEchoGame({ bestScore = 0, onGameReward }) {
  const { user } = useAuth()
  const { celebrate } = useCelebration()

  const [tileCount, setTileCount] = useState(4)
  const [localMuted, setLocalMuted] = useState(() => Boolean(user?.alarm_prefs?.alarm_muted))
  const [phase, setPhase] = useState('idle') // idle | watching | input | gameover
  const [sequence, setSequence] = useState([])
  const [userStep, setUserStep] = useState(0)
  const [litTile, setLitTile] = useState(null)
  const [roundReached, setRoundReached] = useState(0)
  const [newRecord, setNewRecord] = useState(false)
  const [xpAwarded, setXpAwarded] = useState(0)

  const [localBest, setLocalBest] = useState(() => Number(localStorage.getItem('sb_echo_best') || 0))
  const timersRef = useRef([])
  const mutedRef = useRef(localMuted)

  useEffect(() => {
    mutedRef.current = localMuted
  }, [localMuted])

  const clearScheduled = () => {
    timersRef.current.forEach((id) => clearTimeout(id))
    timersRef.current = []
  }

  useEffect(() => () => clearScheduled(), [])

  const playSequence = useCallback((seq) => {
    clearScheduled()
    setPhase('watching')
    setUserStep(0)
    const stepMs = Math.max(250, 560 - seq.length * 28)
    const litMs = Math.round(stepMs * 0.65)

    seq.forEach((tileIdx, idx) => {
      const startAt = 320 + idx * stepMs
      const tOn = setTimeout(() => {
        setLitTile(tileIdx)
        playNote(ECHO_TILES[tileIdx]?.freq || 523.25, mutedRef.current, litMs / 1000)
      }, startAt)
      const tOff = setTimeout(() => {
        setLitTile(null)
      }, startAt + litMs)
      timersRef.current.push(tOn, tOff)
    })

    const tReady = setTimeout(() => {
      setLitTile(null)
      setPhase('input')
    }, 340 + seq.length * stepMs)
    timersRef.current.push(tReady)
  }, [])

  const startNewGame = (count = tileCount) => {
    clearScheduled()
    setTileCount(count)
    setNewRecord(false)
    setXpAwarded(0)
    setRoundReached(0)
    const first = [Math.floor(Math.random() * count)]
    setSequence(first)
    playSequence(first)
  }

  const handleTileTap = (tileId) => {
    if (phase !== 'input') return
    setLitTile(tileId)
    const tOff = setTimeout(() => setLitTile(null), 190)
    timersRef.current.push(tOff)

    if (sequence[userStep] === tileId) {
      playNote(ECHO_TILES[tileId]?.freq || 523.25, mutedRef.current, 0.2)
      const nextStep = userStep + 1
      if (nextStep === sequence.length) {
        const clearedRounds = sequence.length
        setRoundReached(clearedRounds)
        const nextSeq = [...sequence, Math.floor(Math.random() * tileCount)]
        setSequence(nextSeq)
        const tNext = setTimeout(() => playSequence(nextSeq), 520)
        timersRef.current.push(tNext)
      } else {
        setUserStep(nextStep)
      }
    } else {
      playNote(196, mutedRef.current, 0.35)
      setPhase('gameover')
      const finalRound = roundReached
      const currentRecord = Math.max(bestScore, localBest)
      const beatRecord = finalRound > currentRecord && finalRound > 0
      setNewRecord(beatRecord)
      if (finalRound > currentRecord) {
        localStorage.setItem('sb_echo_best', String(finalRound))
        setLocalBest(finalRound)
      }
      if (finalRound >= 1) {
        const xp = Math.min(25, 5 + finalRound * 3)
        setXpAwarded(xp)
        celebrate({
          xp,
          label: beatRecord ? `New Pattern Record: Round ${finalRound}!` : `Pattern Echo: Round ${finalRound}`,
        })
        focusApi
          .rewardGame('pattern_echo', finalRound, xp, getLocalDateStr())
          .then((res) => onGameReward?.(res))
          .catch(() => {})
      }
    }
  }

  const activeTiles = ECHO_TILES.slice(0, tileCount)
  const record = Math.max(bestScore, localBest, roundReached)

  return (
    <div className="mini-game-wrap">
      <div className="flex-between" style={{ marginBlockEnd: '0.9rem', gap: '0.6rem' }}>
        <div className="flex-row">
          <button
            type="button"
            className={`btn btn-sm ${tileCount === 4 ? 'btn-primary' : 'btn-secondary'}`}
            disabled={phase === 'watching' || phase === 'input'}
            onClick={() => setTileCount(4)}
          >
            4 Tiles (Classic)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tileCount === 6 ? 'btn-primary' : 'btn-secondary'}`}
            disabled={phase === 'watching' || phase === 'input'}
            onClick={() => setTileCount(6)}
          >
            6 Tiles (Challenge)
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setLocalMuted((m) => !m)}
            title={localMuted ? 'Unmute game tones' : 'Mute game tones'}
          >
            {localMuted ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
            <span>{localMuted ? 'Muted' : 'Sound On'}</span>
          </button>
        </div>

        <div className="flex-row">
          <span className="badge badge-primary tabular">
            Round: {phase === 'idle' ? 0 : sequence.length}
          </span>
          <span className="badge badge-sage tabular">Best Round: {record}</span>
        </div>
      </div>

      <div className="echo-stage">
        <div className="echo-status-banner">
          {phase === 'idle'
            ? 'Watch the glowing tiles, then repeat the sequence!'
            : phase === 'watching'
              ? 'Watch carefully…'
              : phase === 'input'
                ? `Your turn! (${userStep}/${sequence.length})`
                : `Game Over · Cleared ${roundReached} round(s)!`}
        </div>

        {phase === 'gameover' ? (
          <div className="flex-row" style={{ justifyContent: 'center', marginBlockEnd: '0.75rem' }}>
            <StudyMascot
              mood={newRecord || roundReached >= 3 ? 'cheer' : 'wave'}
              size={84}
              caption={newRecord ? 'New Personal Record!' : xpAwarded > 0 ? `+${xpAwarded} XP Earned!` : 'Try another run!'}
            />
          </div>
        ) : null}

        <div className={`echo-grid echo-grid-${tileCount}`}>
          {activeTiles.map((tile) => {
            const isLit = litTile === tile.id
            return (
              <button
                key={tile.id}
                type="button"
                disabled={phase !== 'input'}
                className={`echo-pad ${isLit ? 'lit' : ''}`}
                style={{
                  background: isLit ? tile.glow : tile.color,
                  boxShadow: isLit ? `0 0 26px ${tile.color}` : '0 6px 14px rgba(15, 23, 42, 0.14)',
                }}
                aria-label={`${tile.label} tone pad`}
                onClick={() => handleTileTap(tile.id)}
              >
                <span>{tile.label}</span>
              </button>
            )
          })}
        </div>

        {phase === 'idle' || phase === 'gameover' ? (
          <button
            type="button"
            className="btn btn-primary btn-lg"
            style={{ marginBlockStart: '1rem' }}
            onClick={() => startNewGame(tileCount)}
          >
            {phase === 'gameover' ? <RotateCcw size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
            <span>{phase === 'gameover' ? 'Play Again' : 'Start Pattern Echo'}</span>
          </button>
        ) : null}
      </div>
    </div>
  )
}
