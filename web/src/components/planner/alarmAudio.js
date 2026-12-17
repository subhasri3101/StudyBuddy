let sharedCtx = null

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!sharedCtx) {
    sharedCtx = new Ctx()
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {})
  }
  return sharedCtx
}

export function unlockAlarmAudio() {
  getAudioContext()
}

export function playAlarmToneOnce(tone = 'chime', volume = 0.7) {
  const ctx = getAudioContext()
  if (!ctx) return
  const vol = Math.min(1, Math.max(0.05, Number(volume) || 0.7))
  const now = ctx.currentTime

  const notes =
    tone === 'bell'
      ? [
          { freq: 659.25, delay: 0, dur: 0.35, type: 'triangle' },
          { freq: 880.0, delay: 0.18, dur: 0.45, type: 'triangle' },
        ]
      : tone === 'pulse'
        ? [
            { freq: 523.25, delay: 0, dur: 0.18, type: 'sine' },
            { freq: 523.25, delay: 0.24, dur: 0.18, type: 'sine' },
            { freq: 659.25, delay: 0.48, dur: 0.28, type: 'sine' },
          ]
        : [
            { freq: 523.25, delay: 0, dur: 0.28, type: 'sine' },
            { freq: 659.25, delay: 0.16, dur: 0.28, type: 'sine' },
            { freq: 783.99, delay: 0.32, dur: 0.45, type: 'sine' },
          ]

  notes.forEach(({ freq, delay, dur, type }) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now + delay)

    gain.gain.setValueAtTime(0.0001, now + delay)
    gain.gain.exponentialRampToValueAtTime(vol * 0.28, now + delay + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now + delay)
    osc.stop(now + delay + dur + 0.04)
  })
}
