/* Original geometric vector scholar avatars for Study Buddy students */

export const AVATAR_CATALOG = {
  scholar_owl: { labelEn: 'Scholar Owl', labelTa: 'அறிவு ஆந்தை', bg: '#E6F0EC', ring: '#4B6B5A' },
  math_fox: { labelEn: 'Logic Fox', labelTa: 'தர்க்க நரி', bg: '#FBECE2', ring: '#C9643B' },
  science_panda: { labelEn: 'Lab Panda', labelTa: 'அறிவியல் பாண்டா', bg: '#E7EEF8', ring: '#2B5B84' },
  astro_cat: { labelEn: 'Astro Cat', labelTa: 'விண்வெளி பூனை', bg: '#EFEAF8', ring: '#5E4B8B' },
  lotus_deer: { labelEn: 'Lotus Deer', labelTa: 'தாமரை மான்', bg: '#FBF2DE', ring: '#B57B1C' },
  tamil_peacock: { labelEn: 'Tamil Peacock', labelTa: 'தமிழ் மயில்', bg: '#E4F4F1', ring: '#1F7A6E' },
  geo_turtle: { labelEn: 'Compass Turtle', labelTa: 'திசைகாட்டி ஆமை', bg: '#EBF3E3', ring: '#4E7A3E' },
  star_lion: { labelEn: 'Quest Lion', labelTa: 'வீர சிங்கம்', bg: '#FDF0DE', ring: '#B66A1E' },
}

export function StudentAvatar({ avatarId = 'scholar_owl', avatarDataUrl = '', size = 56, alt = '' }) {
  const meta = AVATAR_CATALOG[avatarId] || AVATAR_CATALOG.scholar_owl

  if (avatarDataUrl) {
    return (
      <img
        src={avatarDataUrl}
        alt={alt || meta.labelEn}
        width={size}
        height={size}
        style={{
          inlineSize: `${size}px`,
          blockSize: `${size}px`,
          borderRadius: '999px',
          objectFit: 'cover',
          border: `2.5px solid ${meta.ring}`,
          flexShrink: 0,
          display: 'block',
        }}
      />
    )
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={meta.labelEn}
      style={{ flexShrink: 0 }}
    >
      <circle cx="32" cy="32" r="30" fill={meta.bg} stroke={meta.ring} strokeWidth="2.5" />
      {avatarId === 'math_fox' && (
        <>
          <path d="M16 20 L24 30 L16 36 Z" fill="#D97242" />
          <path d="M48 20 L40 30 L48 36 Z" fill="#D97242" />
          <circle cx="32" cy="36" r="14" fill="#E68352" />
          <path d="M22 39 Q32 50 42 39 Q32 45 22 39 Z" fill="#FFFDF9" />
          <circle cx="27" cy="34" r="2.2" fill="#16243E" />
          <circle cx="37" cy="34" r="2.2" fill="#16243E" />
          <circle cx="32" cy="40" r="2.4" fill="#16243E" />
        </>
      )}
      {avatarId === 'science_panda' && (
        <>
          <circle cx="21" cy="22" r="6" fill="#1E293B" />
          <circle cx="43" cy="22" r="6" fill="#1E293B" />
          <circle cx="32" cy="36" r="15" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.5" />
          <ellipse cx="26" cy="34" rx="4" ry="5" fill="#1E293B" />
          <ellipse cx="38" cy="34" rx="4" ry="5" fill="#1E293B" />
          <circle cx="26" cy="34" r="1.6" fill="#FFFFFF" />
          <circle cx="38" cy="34" r="1.6" fill="#FFFFFF" />
          <ellipse cx="32" cy="40" rx="2.5" ry="1.8" fill="#1E293B" />
        </>
      )}
      {avatarId === 'astro_cat' && (
        <>
          <path d="M19 22 L23 32 L15 32 Z" fill="#6D5A9E" />
          <path d="M45 22 L41 32 L49 32 Z" fill="#6D5A9E" />
          <circle cx="32" cy="36" r="14" fill="#8A76BA" />
          <rect x="21" y="29" width="22" height="9" rx="4.5" fill="#E8F4FA" stroke="#16243E" strokeWidth="1.5" />
          <circle cx="27" cy="33.5" r="1.8" fill="#16243E" />
          <circle cx="37" cy="33.5" r="1.8" fill="#16243E" />
          <path d="M29 42 Q32 45 35 42" stroke="#16243E" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {avatarId === 'lotus_deer' && (
        <>
          <path d="M23 24 L18 14 M21 19 L16 20" stroke="#7D5422" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M41 24 L46 14 M43 19 L48 20" stroke="#7D5422" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="32" cy="37" rx="13" ry="14" fill="#C98D49" />
          <ellipse cx="32" cy="42" rx="7" ry="6" fill="#F9ECD9" />
          <circle cx="27" cy="34" r="2" fill="#16243E" />
          <circle cx="37" cy="34" r="2" fill="#16243E" />
          <circle cx="32" cy="40" r="2.2" fill="#16243E" />
        </>
      )}
      {avatarId === 'tamil_peacock' && (
        <>
          <path d="M32 13 L32 21 M27 15 L30 21 M37 15 L34 21" stroke="#1F7A6E" strokeWidth="2" strokeLinecap="round" />
          <circle cx="27" cy="14" r="2" fill="#D9A02E" />
          <circle cx="32" cy="12" r="2.2" fill="#D9A02E" />
          <circle cx="37" cy="14" r="2" fill="#D9A02E" />
          <circle cx="32" cy="36" r="14" fill="#2A8C7D" />
          <circle cx="27" cy="33" r="2" fill="#FFFFFF" />
          <circle cx="37" cy="33" r="2" fill="#FFFFFF" />
          <circle cx="27" cy="33" r="1" fill="#16243E" />
          <circle cx="37" cy="33" r="1" fill="#16243E" />
          <path d="M29 38 L32 43 L35 38 Z" fill="#E6A938" />
        </>
      )}
      {avatarId === 'geo_turtle' && (
        <>
          <circle cx="32" cy="37" r="15" fill="#5A8F49" />
          <path d="M24 31 L32 26 L40 31 L40 42 L32 47 L24 42 Z" fill="#77AD62" stroke="#365A2B" strokeWidth="1.5" />
          <circle cx="27" cy="35" r="2" fill="#16243E" />
          <circle cx="37" cy="35" r="2" fill="#16243E" />
          <path d="M28 41 Q32 44 36 41" stroke="#16243E" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {avatarId === 'star_lion' && (
        <>
          <circle cx="32" cy="35" r="18" fill="#B86B24" />
          <circle cx="32" cy="36" r="12" fill="#E9B25C" />
          <circle cx="28" cy="34" r="2" fill="#16243E" />
          <circle cx="36" cy="34" r="2" fill="#16243E" />
          <path d="M30 39 L32 41 L34 39 Z" fill="#16243E" />
          <path d="M28 43 Q32 45 36 43" stroke="#16243E" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {(avatarId === 'scholar_owl' || !AVATAR_CATALOG[avatarId]) && (
        <>
          <circle cx="32" cy="36" r="14" fill="#4B6B5A" />
          <path d="M22 23 L32 17 L42 23 L32 28 Z" fill="#16243E" />
          <circle cx="26.5" cy="35" r="5" fill="#FFFFFF" stroke="#16243E" strokeWidth="1.5" />
          <circle cx="37.5" cy="35" r="5" fill="#FFFFFF" stroke="#16243E" strokeWidth="1.5" />
          <circle cx="26.5" cy="35" r="2" fill="#16243E" />
          <circle cx="37.5" cy="35" r="2" fill="#16243E" />
          <path d="M30 40 L32 44 L34 40 Z" fill="#D99B26" />
        </>
      )}
    </svg>
  )
}
