export function DataStreamVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c1014]">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] bg-[size:42px_42px]" />
      <svg viewBox="0 0 600 240" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 175 C105 145 130 172 215 125 S360 68 450 96 S545 44 600 60" fill="none" stroke="#F2B705" strokeWidth="2" />
        <path d="M0 205 C100 168 148 204 230 150 S360 106 455 122 S550 78 600 94" fill="none" stroke="#6c707b" strokeOpacity=".5" />
        <circle cx="360" cy="92" r="6" fill="#F2B705" /><circle cx="360" cy="92" r="18" fill="none" stroke="#F2B705" strokeOpacity=".45" />
      </svg>
    </div>
  )
}

export function TopographyVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0d1116]">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] bg-[size:48px_48px]" />
      <svg viewBox="0 0 600 240" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 170 C130 85 185 220 310 120 S455 55 600 100" fill="none" stroke="#59616d" strokeWidth="1.5" />
        <path d="M0 190 C130 105 185 240 310 140 S455 75 600 120" fill="none" stroke="#F2B705" strokeWidth="2" />
        <path d="M0 210 C130 125 185 260 310 160 S455 95 600 140" fill="none" stroke="#59616d" strokeWidth="1.5" />
      </svg>
    </div>
  )
}
