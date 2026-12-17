const PLANT_LABELS = {
  sunflower: 'Sunflower',
  lotus: 'Lotus',
  cactus: 'Cactus',
  fern: 'Silver Fern',
  bonsai: 'Study Tree',
}

export function getPlantLabel(plantType) {
  return PLANT_LABELS[plantType] || 'Study Plant'
}

export default function FocusPlantArt({ plantType = 'sunflower', progress = 100, size = 120, animate = false }) {
  const pct = Math.max(0, Math.min(100, progress))
  const stage = pct < 15 ? 0 : pct < 40 ? 1 : pct < 70 ? 2 : pct < 99 ? 3 : 4

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      role="img"
      aria-label={`${getPlantLabel(plantType)} at stage ${stage + 1} of 5`}
      className={`plant-svg ${animate ? 'plant-sway' : ''}`}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <circle
        cx="60"
        cy="58"
        r="52"
        fill={stage === 4 ? '#ECFDF5' : '#FFFDF9'}
        stroke={stage === 4 ? '#6EE7B7' : '#E2E8F0'}
        strokeWidth="2.5"
      />

      {stage === 4 && (
        <g className="plant-sparkles" opacity="0.85">
          <circle cx="26" cy="36" r="2.5" fill="#F59E0B" />
          <circle cx="94" cy="32" r="3" fill="#10B981" />
          <circle cx="88" cy="64" r="2" fill="#3B82F6" />
        </g>
      )}

      <ellipse cx="60" cy="86" rx="22" ry="5" fill="#78350F" />
      <path d="M38 86 H82 L76 108 H44 Z" fill="#EA580C" stroke="#9A3412" strokeWidth="2" strokeLinejoin="round" />
      <rect x="34" y="81" width="52" height="7" rx="3.5" fill="#FB923C" stroke="#9A3412" strokeWidth="2" />

      {stage === 0 && (
        <ellipse cx="60" cy="83" rx="5" ry="3.5" fill="#D97706" stroke="#92400E" strokeWidth="1.5" />
      )}

      {stage >= 1 && (
        <path
          d={
            stage === 1
              ? 'M60 84 Q60 74 60 68'
              : stage === 2
                ? 'M60 84 Q58 68 60 54'
                : 'M60 84 Q57 62 60 40'
          }
          stroke="#059669"
          strokeWidth="4"
          strokeLinecap="round"
        />
      )}

      {stage === 1 && (
        <>
          <ellipse cx="53" cy="68" rx="6" ry="3.5" transform="rotate(-20 53 68)" fill="#34D399" stroke="#059669" strokeWidth="1.5" />
          <ellipse cx="67" cy="68" rx="6" ry="3.5" transform="rotate(20 67 68)" fill="#34D399" stroke="#059669" strokeWidth="1.5" />
        </>
      )}

      {stage >= 2 && (
        <>
          <path d="M60 67 Q44 63 42 54 Q52 54 60 63" fill="#10B981" stroke="#047857" strokeWidth="1.6" />
          <path d="M60 62 Q76 58 78 49 Q68 49 60 58" fill="#34D399" stroke="#047857" strokeWidth="1.6" />
        </>
      )}

      {stage === 3 && (
        <circle cx="60" cy="36" r="8" fill={plantType === 'cactus' ? '#10B981' : '#FDE047'} stroke="#D97706" strokeWidth="2" />
      )}

      {stage === 4 && plantType === 'sunflower' && (
        <g>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="60"
              cy="22"
              rx="5"
              ry="10"
              fill="#FBBF24"
              stroke="#D97706"
              strokeWidth="1.2"
              transform={`rotate(${deg} 60 36)`}
            />
          ))}
          <circle cx="60" cy="36" r="9" fill="#78350F" />
          <circle cx="57" cy="34" r="1.5" fill="#FDE68A" />
          <circle cx="63" cy="37" r="1.5" fill="#FDE68A" />
        </g>
      )}

      {stage === 4 && plantType === 'lotus' && (
        <g>
          <ellipse cx="48" cy="37" rx="8" ry="12" transform="rotate(-25 48 37)" fill="#F9A8D4" stroke="#DB2777" strokeWidth="1.5" />
          <ellipse cx="72" cy="37" rx="8" ry="12" transform="rotate(25 72 37)" fill="#F9A8D4" stroke="#DB2777" strokeWidth="1.5" />
          <ellipse cx="60" cy="34" rx="8" ry="14" fill="#F472B6" stroke="#BE185D" strokeWidth="1.6" />
          <circle cx="60" cy="35" r="4" fill="#FDE047" />
        </g>
      )}

      {stage === 4 && plantType === 'cactus' && (
        <g>
          <rect x="52" y="34" width="16" height="48" rx="8" fill="#10B981" stroke="#047857" strokeWidth="2" />
          <path d="M52 54 H44 V42" stroke="#10B981" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M68 48 H76 V38" stroke="#10B981" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="60" cy="31" r="5" fill="#FB7185" />
        </g>
      )}

      {stage === 4 && plantType === 'fern' && (
        <g>
          <path d="M60 44 Q42 28 36 35 Q45 45 60 48" fill="#34D399" stroke="#059669" strokeWidth="1.5" />
          <path d="M60 44 Q78 28 84 35 Q75 45 60 48" fill="#34D399" stroke="#059669" strokeWidth="1.5" />
          <path d="M60 40 Q60 18 60 22 Q70 30 60 40" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
        </g>
      )}

      {stage === 4 && plantType === 'bonsai' && (
        <g>
          <path d="M60 82 Q52 64 56 46 Q64 38 66 30" stroke="#78350F" strokeWidth="5" strokeLinecap="round" />
          <circle cx="48" cy="40" r="11" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
          <circle cx="68" cy="32" r="13" fill="#34D399" stroke="#059669" strokeWidth="1.5" />
          <circle cx="75" cy="44" r="9" fill="#059669" />
        </g>
      )}
    </svg>
  )
}
