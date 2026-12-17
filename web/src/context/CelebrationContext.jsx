import { Sparkles, Trophy } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

const CelebrationContext = createContext(null)

const CONFETTI_PIECES = [
  { id: 1, x: '12%', color: '#2563EB', delay: '0s' },
  { id: 2, x: '22%', color: '#10B981', delay: '0.08s' },
  { id: 3, x: '32%', color: '#F59E0B', delay: '0.04s' },
  { id: 4, x: '44%', color: '#EC4899', delay: '0.12s' },
  { id: 5, x: '56%', color: '#8B5CF6', delay: '0.02s' },
  { id: 6, x: '68%', color: '#10B981', delay: '0.1s' },
  { id: 7, x: '78%', color: '#2563EB', delay: '0.06s' },
  { id: 8, x: '88%', color: '#F59E0B', delay: '0.14s' },
]

export function CelebrationProvider({ children }) {
  const [burst, setBurst] = useState(null) // { key, xp, label, badges }
  const timerRef = useRef(null)

  const celebrate = useCallback(({ xp = 0, label = 'Great job!', badges = [] } = {}) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setBurst({
      key: Date.now(),
      xp,
      label,
      badges,
    })
    timerRef.current = setTimeout(() => {
      setBurst(null)
    }, 3200)
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  return (
    <CelebrationContext.Provider value={{ celebrate, isCheering: Boolean(burst) }}>
      {children}

      {burst ? (
        <div className="celebration-layer" aria-live="polite">
          <div className="confetti-rain" aria-hidden="true">
            {CONFETTI_PIECES.map((p) => (
              <span
                key={`${burst.key}-${p.id}`}
                className="confetti-dot"
                style={{ insetInlineStart: p.x, background: p.color, animationDelay: p.delay }}
              />
            ))}
          </div>

          <div key={burst.key} className="xp-popup-toast">
            <Sparkles size={18} style={{ color: '#F59E0B' }} aria-hidden="true" />
            <div>
              <div className="xp-popup-title">
                {burst.xp > 0 ? `+${burst.xp} XP!` : 'Milestone Unlocked!'}{' '}
                <span>{burst.label}</span>
              </div>
              {burst.badges?.length > 0 ? (
                <div className="xp-popup-badge">
                  <Trophy size={13} aria-hidden="true" />
                  <span>Badge: {burst.badges.map((b) => b.title_en).join(', ')}</span>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </CelebrationContext.Provider>
  )
}

export function useCelebration() {
  const ctx = useContext(CelebrationContext)
  if (!ctx) throw new Error('useCelebration must be used within CelebrationProvider')
  return ctx
}
