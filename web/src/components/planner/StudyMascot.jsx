export default function StudyMascot({ mood = 'wave', size = 108, caption = '' }) {
  const isCheer = mood === 'cheer'
  const isFocus = mood === 'focus'
  const isSleepy = mood === 'sleepy'

  return (
    <div className={`mascot-wrap mascot-${mood}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        role="img"
        aria-label={`Study Buddy mascot (${mood})`}
        className="mascot-svg"
      >
        {/* Background halo */}
        <circle
          cx="60"
          cy="62"
          r="50"
          fill={isCheer ? '#FEF3C7' : isFocus ? '#DBEAFE' : isSleepy ? '#EDE9FE' : '#E0F2FE'}
          stroke={isCheer ? '#F59E0B' : isFocus ? '#3B82F6' : isSleepy ? '#8B5CF6' : '#7DD3FC'}
          strokeWidth="2.5"
        />

        {/* Sparkle stars when cheering */}
        {isCheer && (
          <g className="mascot-stars">
            <path d="M22 24 L25 30 L31 31 L26 35 L27 41 L22 38 L17 41 L18 35 L13 31 L19 30 Z" fill="#F59E0B" />
            <path d="M98 20 L100 25 L105 26 L101 29 L102 34 L98 31 L94 34 L95 29 L91 26 L96 25 Z" fill="#10B981" />
          </g>
        )}

        {/* Cozy sleep Zs */}
        {isSleepy && (
          <g fill="#6D28D9" fontWeight="900" fontFamily="Nunito, sans-serif">
            <text x="86" y="34" fontSize="13">z</text>
            <text x="95" y="24" fontSize="16">Z</text>
          </g>
        )}

        {/* Owl Scholar Cap */}
        <path d="M36 33 L60 22 L84 33 L60 42 Z" fill="#1E3A8A" />
        <path d="M80 35 V47" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="80" cy="49" r="3" fill="#F59E0B" />

        {/* Body */}
        <ellipse cx="60" cy="70" rx="28" ry="30" fill="#4F46E5" />
        <ellipse cx="60" cy="76" rx="18" ry="20" fill="#EEF2FF" />

        {/* Left Wing */}
        <ellipse
          cx="30"
          cy="71"
          rx="9"
          ry="16"
          transform={isCheer ? 'rotate(35 30 71)' : 'rotate(12 30 71)'}
          fill="#4338CA"
        />

        {/* Right Wing (Waves!) */}
        <ellipse
          cx="90"
          cy={isCheer || mood === 'wave' ? '58' : '71'}
          rx="9"
          ry="16"
          transform={isCheer || mood === 'wave' ? 'rotate(-42 90 58)' : 'rotate(-12 90 71)'}
          fill="#4338CA"
          className={mood === 'wave' ? 'mascot-wing-wave' : ''}
        />

        {/* Eyes */}
        <circle cx="48" cy="59" r="10" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
        <circle cx="72" cy="59" r="10" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />

        {isSleepy ? (
          <>
            <path d="M43 60 Q48 64 53 60" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M67 60 Q72 64 77 60" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx={isFocus ? 49 : 48} cy={isFocus ? 61 : 59} r="4.2" fill="#0F172A" />
            <circle cx={isFocus ? 73 : 72} cy={isFocus ? 61 : 59} r="4.2" fill="#0F172A" />
            <circle cx="46.5" cy="57" r="1.5" fill="#FFFFFF" />
            <circle cx="70.5" cy="57" r="1.5" fill="#FFFFFF" />
          </>
        )}

        {/* Focus glasses rim when studying */}
        {isFocus && (
          <path d="M58 59 H62" stroke="#1E293B" strokeWidth="2.5" />
        )}

        {/* Beak */}
        <path d="M56 66 L60 73 L64 66 Z" fill="#F59E0B" stroke="#D97706" strokeWidth="1" strokeLinejoin="round" />

        {/* Feet */}
        <path d="M47 98 L44 104 M50 98 L50 105 M70 98 L70 105 M73 98 L76 104" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {caption ? <span className="mascot-caption">{caption}</span> : null}
    </div>
  )
}
