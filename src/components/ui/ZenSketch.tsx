export default function ZenSketch({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 280 132"
      className={`select-none pointer-events-none ${className}`}
      aria-hidden="true"
    >
      {/* 柔和落日圆点 */}
      <circle cx="198" cy="33" r="9" fill="var(--paper-sun)" opacity="0.72" />

      {/* 极细远山轮廓线 */}
      <path
        d="M110 78 C128 68, 145 58, 162 56 C174 54, 184 44, 198 46 C210 48, 224 38, 236 44 C248 50, 260 60, 274 66"
        fill="none"
        stroke="var(--paper-sketch)"
        strokeWidth="0.95"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M142 78 C162 66, 178 62, 194 64 C210 66, 228 54, 246 62 C256 66, 266 72, 274 75"
        fill="none"
        stroke="var(--paper-sketch)"
        strokeWidth="0.75"
        strokeLinecap="round"
        opacity="0.38"
      />
      <path
        d="M188 47 L198 58 M234 45 L224 58 M160 57 L168 68"
        stroke="var(--paper-sketch)"
        strokeWidth="0.65"
        opacity="0.28"
      />

      {/* 湖面水平线与淡淡水波 */}
      <line x1="104" y1="80" x2="272" y2="80" stroke="var(--paper-sketch)" strokeWidth="0.85" opacity="0.45" />
      <line x1="176" y1="87" x2="232" y2="87" stroke="var(--paper-sketch)" strokeWidth="0.7" opacity="0.3" />
      <line x1="190" y1="93" x2="246" y2="93" stroke="var(--paper-sketch)" strokeWidth="0.65" opacity="0.25" />
      <line x1="158" y1="99" x2="206" y2="99" stroke="var(--paper-sketch)" strokeWidth="0.6" opacity="0.22" />

      {/* 近景坡岸与山石 */}
      <path
        d="M18 98 C56 96, 94 102, 134 112 C156 117, 176 121, 196 122"
        fill="none"
        stroke="var(--paper-sketch)"
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.62"
      />
      <path
        d="M108 106 C114 98, 128 97, 134 105 C136 108, 132 110, 124 110"
        fill="none"
        stroke="var(--paper-sketch)"
        strokeWidth="0.85"
        opacity="0.55"
      />

      {/* 高松 */}
      <g stroke="var(--paper-sketch)" strokeLinecap="round" fill="none" opacity="0.82">
        <line x1="78" y1="101" x2="82" y2="20" strokeWidth="1.15" />
        <path d="M81 26 l-7 5 M81 26 l6 4" strokeWidth="0.85" />
        <path d="M81 35 l-14 6 M81 36 l13 5" strokeWidth="0.9" />
        <path d="M80 46 l-19 7 M80 47 l18 6" strokeWidth="0.95" />
        <path d="M80 58 l-22 8 M80 59 l20 6" strokeWidth="0.95" />
        <path d="M79 71 l-18 6 M79 72 l16 5" strokeWidth="0.9" />
      </g>

      {/* 伴松 */}
      <g stroke="var(--paper-sketch)" strokeLinecap="round" fill="none" opacity="0.65">
        <line x1="56" y1="99" x2="54" y2="42" strokeWidth="1" />
        <path d="M54 48 l-7 4 M54 48 l7 4" strokeWidth="0.8" />
        <path d="M54 57 l-13 5 M54 58 l11 5" strokeWidth="0.85" />
        <path d="M55 68 l-15 6 M55 68 l14 5" strokeWidth="0.85" />
        <path d="M55 79 l-12 5 M55 79 l11 4" strokeWidth="0.8" />
      </g>

      {/* 细草 */}
      <path
        d="M40 98 l-3-6 M43 98 l1-8 M92 103 l3-7 M96 104 l5-5"
        stroke="var(--paper-sketch)"
        strokeWidth="0.8"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  )
}
