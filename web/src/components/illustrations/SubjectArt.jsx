/* Playful, colourful original SVG emblems for TN State Board subjects, badges, and empty states */

export const SUBJECT_PALETTE = {
  MATH: {
    bg: '#EEF4FF',
    border: '#BFDBFE',
    accent: '#2563EB',
    bar: '#3B82F6',
    soft: '#DBEAFE',
  },
  SCI: {
    bg: '#ECFDF5',
    border: '#A7F3D0',
    accent: '#059669',
    bar: '#10B981',
    soft: '#D1FAE5',
  },
  SOC: {
    bg: '#FFFBEB',
    border: '#FDE68A',
    accent: '#D97706',
    bar: '#F59E0B',
    soft: '#FEF3C7',
  },
  ENG: {
    bg: '#F5F3FF',
    border: '#DDD6FE',
    accent: '#7C3AED',
    bar: '#8B5CF6',
    soft: '#EDE9FE',
  },
  TAM: {
    bg: '#FFF1F2',
    border: '#FECDD3',
    accent: '#E11D48',
    bar: '#F43F5E',
    soft: '#FFE4E6',
  },
}

export function SubjectIllustration({ code = 'MATH', size = 54 }) {
  const pal = SUBJECT_PALETTE[code] || SUBJECT_PALETTE.MATH
  return (
    <svg width={size} height={size} viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="52" height="52" rx="14" fill={pal.soft} stroke={pal.border} strokeWidth="2" />
      {code === 'MATH' && (
        <>
          <path d="M15 39 L28 15 L41 39 Z" fill="#FFFFFF" stroke={pal.accent} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="28" cy="31" r="4" fill="#F59E0B" />
          <path d="M36 16 H44 M40 12 V20" stroke={pal.accent} strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {code === 'SCI' && (
        <>
          <path
            d="M23 14 H33 M24 14 V23 L16 38 C15.2 39.6 16.3 41 18 41 H38 C39.7 41 40.8 39.6 40 38 L32 23 V14"
            fill="#FFFFFF"
            stroke={pal.accent}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M19.5 33 H36.5 L38 38 C38.3 38.7 37.8 39.4 37 39.4 H19 C18.2 39.4 17.7 38.7 18 38 Z" fill="#34D399" />
          <circle cx="25" cy="30" r="2" fill={pal.accent} />
          <circle cx="31" cy="27" r="1.5" fill={pal.accent} />
        </>
      )}
      {code === 'SOC' && (
        <>
          <circle cx="28" cy="28" r="13" fill="#FFFFFF" stroke={pal.accent} strokeWidth="2.4" />
          <ellipse cx="28" cy="28" rx="6" ry="13" fill="#FEF3C7" stroke={pal.accent} strokeWidth="2" />
          <path d="M15 28 H41 M17 22 H39 M17 34 H39" stroke={pal.accent} strokeWidth="1.8" />
        </>
      )}
      {code === 'ENG' && (
        <>
          <path
            d="M15 18 C20 15 25 16 28 19 C31 16 36 15 41 18 V38 C36 35 31 36 28 39 C25 36 20 35 15 38 Z"
            fill="#FFFFFF"
            stroke={pal.accent}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M28 19 V39" stroke={pal.accent} strokeWidth="2" />
          <path d="M19 23 H24 M19 28 H24 M32 23 H37 M32 28 H37" stroke="#A78BFA" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {code === 'TAM' && (
        <>
          <circle cx="28" cy="28" r="14" fill="#FFFFFF" stroke={pal.accent} strokeWidth="2.4" />
          <text
            x="28"
            y="34"
            textAnchor="middle"
            fill={pal.accent}
            fontSize="18"
            fontWeight="800"
            fontFamily="Noto Sans Tamil, sans-serif"
          >
            த
          </text>
        </>
      )}
    </svg>
  )
}

export function BadgeCrest({ unlocked = false, size = 48 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" fill="none" aria-hidden="true">
      <circle
        cx="26"
        cy="26"
        r="23"
        fill={unlocked ? '#FEF3C7' : '#F1F5F9'}
        stroke={unlocked ? '#F59E0B' : '#CBD5E1'}
        strokeWidth="2.5"
      />
      <path
        d="M26 11 L30 19.5 L39.2 20.8 L32.6 27.3 L34.2 36.5 L26 32.1 L17.8 36.5 L19.4 27.3 L12.8 20.8 L22 19.5 Z"
        fill={unlocked ? '#F59E0B' : '#CBD5E1'}
        stroke={unlocked ? '#D97706' : '#94A3B8'}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function EmptyQuestArt({ size = 88 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" fill="none" aria-hidden="true">
      <circle cx="48" cy="48" r="42" fill="#EEF4FF" stroke="#BFDBFE" strokeWidth="2.5" />
      <path d="M30 62 L48 26 L66 62 Z" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="48" cy="50" r="5" fill="#F59E0B" />
      <path d="M24 68 H72" stroke="#10B981" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
