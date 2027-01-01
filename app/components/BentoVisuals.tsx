export function DataStreamVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c1014]">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.05)_1px,transparent_1px)] bg-[size:42px_42px]" />
      <svg
        viewBox="0 0 600 240"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 175 C105 145 130 172 215 125 S360 68 450 96 S545 44 600 60"
          fill="none"
          stroke="#F2B705"
          strokeWidth="2"
        />
        <path
          d="M0 205 C100 168 148 204 230 150 S360 106 455 122 S550 78 600 94"
          fill="none"
          stroke="#6c707b"
          strokeOpacity=".5"
        />
        <circle cx="360" cy="92" r="6" fill="#F2B705" />
        <circle
          cx="360"
          cy="92"
          r="18"
          fill="none"
          stroke="#F2B705"
          strokeOpacity=".45"
        />
      </svg>
    </div>
  )
}

export function TopographyVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0d1116]">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.05)_1px,transparent_1px)] bg-[size:48px_48px]" />
      <svg
        viewBox="0 0 600 240"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 170 C130 85 185 220 310 120 S455 55 600 100"
          fill="none"
          stroke="#59616d"
          strokeWidth="1.5"
        />
        <path
          d="M0 190 C130 105 185 240 310 140 S455 75 600 120"
          fill="none"
          stroke="#F2B705"
          strokeWidth="2"
        />
        <path
          d="M0 210 C130 125 185 260 310 160 S455 95 600 140"
          fill="none"
          stroke="#59616d"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  )
}

function Engine3DVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0e1624]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(233,196,106,0.14),transparent_60%)]" />
      <svg
        viewBox="0 0 400 250"
        className="h-full w-full"
        aria-hidden="true"
      >
        {/* Subtle blueprint grid */}
        <defs>
          <pattern id="engGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="400" height="250" fill="url(#engGrid)" />
        {/* 4 cylinders / pistons cutaway */}
        {[82, 142, 202, 262].map((cx, idx) => {
          const yOff = [54, 92, 92, 54][idx]
          const firing = idx === 0
          return (
            <g key={cx}>
              <rect
                x={cx - 19}
                y="38"
                width="38"
                height="118"
                rx="4"
                fill="rgba(255,255,255,0.025)"
                stroke="rgba(148,163,184,0.28)"
                strokeWidth="1.2"
              />
              {firing && (
                <ellipse
                  cx={cx}
                  cy="49"
                  rx="14"
                  ry="8"
                  fill="rgba(231,111,81,0.55)"
                />
              )}
              {/* Piston head */}
              <rect
                x={cx - 16}
                y={yOff}
                width="32"
                height="24"
                rx="3"
                fill={firing ? '#e9c46a' : '#2c3d57'}
                stroke={firing ? '#f8d878' : '#64748b'}
                strokeWidth="1.2"
              />
              {/* Connecting rod */}
              <line
                x1={cx}
                y1={yOff + 24}
                x2={cx + (idx % 2 === 0 ? 6 : -6)}
                y2="188"
                stroke="#94a3b8"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx={cx} cy={yOff + 14} r="3" fill="#0e1624" />
            </g>
          )
        })}
        {/* Crankshaft axis */}
        <line x1="48" y1="188" x2="310" y2="188" stroke="#e9c46a" strokeWidth="3.5" strokeLinecap="round" />
        {[82, 142, 202, 262].map((cx) => (
          <circle key={`c-${cx}`} cx={cx} cy="188" r="7" fill="#1b263b" stroke="#e9c46a" strokeWidth="2" />
        ))}
        {/* Mini Dyno curve on right */}
        <path
          d="M312 195 C328 165 344 125 362 96 C372 82 380 86 388 104"
          fill="none"
          stroke="#e76f51"
          strokeWidth="2"
        />
        <path
          d="M312 182 C332 150 350 132 368 134 C378 136 383 144 388 152"
          fill="none"
          stroke="#e9c46a"
          strokeWidth="1.75"
          strokeDasharray="3 3"
        />
        <text x="24" y="228" fill="#94a3b8" fontSize="10" fontFamily="monospace">
          I3 · I4 · I6 · V6 · V8 · 7200 RPM
        </text>
      </svg>
    </div>
  )
}

function WindTunnelVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#071319]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_60%_50%,rgba(56,189,248,0.14),transparent_65%)]" />
      <svg viewBox="0 0 400 250" className="h-full w-full" aria-hidden="true">
        {/* Streamlines */}
        <path d="M0 78 C95 78 135 76 178 60 C225 44 275 56 325 76 C355 86 380 84 400 84" fill="none" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.4" />
        <path d="M0 104 C85 104 120 102 158 84 C205 64 265 68 318 96 C350 112 375 104 400 108" fill="none" stroke="#38bdf8" strokeOpacity="0.8" strokeWidth="1.8" />
        <path d="M0 132 C72 132 104 128 136 108 C178 82 252 80 310 116 C340 134 372 126 400 132" fill="none" stroke="#e0ad27" strokeWidth="2.1" />
        <path d="M0 162 C68 162 96 158 118 152 C142 146 268 164 316 146 C348 134 372 152 400 148" fill="none" stroke="#38bdf8" strokeOpacity="0.55" strokeWidth="1.4" />
        {/* Wake vortex */}
        <path d="M312 128 C332 114 352 134 338 148 C326 158 314 144 324 134" fill="none" stroke="#f59e0b" strokeOpacity="0.65" strokeWidth="1.5" />
        {/* Fastback silhouette */}
        <path
          d="M116 158 L124 142 C136 134 156 128 176 114 C198 100 236 98 268 112 L298 128 L306 138 L304 158 Z"
          fill="#111d24"
          stroke="#e2e8f0"
          strokeOpacity="0.7"
          strokeWidth="1.6"
        />
        {/* Wheels */}
        <circle cx="154" cy="158" r="14" fill="#071319" stroke="#94a3b8" strokeWidth="2" />
        <circle cx="272" cy="158" r="14" fill="#071319" stroke="#94a3b8" strokeWidth="2" />
        {/* Ground line */}
        <line x1="20" y1="174" x2="380" y2="174" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <text x="24" y="222" fill="#7dd3fc" fontSize="10" fontFamily="monospace">
          LBM D2Q9 · Cd 0.28 · 160 KM/H
        </text>
      </svg>
    </div>
  )
}

function OpticsLabVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090a0f]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_68%_54%,rgba(168,85,247,0.14),transparent_58%)]" />
      <svg viewBox="0 0 400 250" className="h-full w-full" aria-hidden="true">
        {/* Incoming white laser ray */}
        <line x1="20" y1="142" x2="172" y2="118" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
        <line x1="20" y1="142" x2="172" y2="118" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="9" strokeLinecap="round" />
        {/* Internal refracted beam */}
        <line x1="172" y1="118" x2="232" y2="128" stroke="#f8fafc" strokeOpacity="0.65" strokeWidth="3.5" />
        {/* Cauchy rainbow dispersion rays */}
        <line x1="232" y1="124" x2="395" y2="96" stroke="#ef4444" strokeWidth="2.4" />
        <line x1="232" y1="126" x2="395" y2="112" stroke="#f97316" strokeWidth="2.4" />
        <line x1="232" y1="128" x2="395" y2="128" stroke="#eab308" strokeWidth="2.4" />
        <line x1="232" y1="130" x2="395" y2="145" stroke="#22c55e" strokeWidth="2.4" />
        <line x1="232" y1="132" x2="395" y2="162" stroke="#38bdf8" strokeWidth="2.4" />
        <line x1="232" y1="134" x2="395" y2="180" stroke="#a855f7" strokeWidth="2.4" />
        {/* Equilateral glass prism */}
        <polygon
          points="200,54 134,174 266,174"
          fill="rgba(226,232,240,0.07)"
          stroke="rgba(248,250,252,0.55)"
          strokeWidth="1.6"
        />
        <text x="24" y="224" fill="#9ca3af" fontSize="10" fontFamily="monospace">
          SNELL · CAUCHY · IOR 1.52
        </text>
      </svg>
    </div>
  )
}

function FaizEnflasyonVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#151310]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_28%,rgba(64,145,108,0.16),transparent_60%)]" />
      <svg viewBox="0 0 400 250" className="h-full w-full" aria-hidden="true">
        {/* Baseline */}
        <line x1="32" y1="186" x2="368" y2="186" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
        <line x1="32" y1="132" x2="368" y2="132" stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" strokeWidth="1" />
        {/* Nominal compound growth */}
        <path
          d="M36 168 C110 158 188 134 256 96 C302 70 338 48 364 34"
          fill="none"
          stroke="#52b788"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Real purchasing power curve */}
        <path
          d="M36 168 C115 164 195 154 275 140 C315 133 342 126 364 120"
          fill="none"
          stroke="#e0ad27"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Inflation erosion curve */}
        <path
          d="M36 168 C115 174 205 182 295 190 C325 193 348 196 364 198"
          fill="none"
          stroke="#e07a5f"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <circle cx="364" cy="34" r="4" fill="#52b788" />
        <circle cx="364" cy="120" r="4" fill="#e0ad27" />
        <circle cx="364" cy="198" r="4" fill="#e07a5f" />
        <text x="32" y="226" fill="#a8a29e" fontSize="10" fontFamily="monospace">
          NOMİNAL · REEL ALIM GÜCÜ · ENFLASYON
        </text>
      </svg>
    </div>
  )
}

function RunLabVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b1015]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_35%_45%,rgba(252,76,2,0.14),transparent_58%)]" />
      <svg viewBox="0 0 400 250" className="h-full w-full" aria-hidden="true">
        {/* Synthetic GPS park loop */}
        <path
          d="M84 148 C62 110 88 64 146 62 C202 60 222 88 264 78 C306 68 336 98 320 136 C304 172 246 178 192 166 C142 154 106 184 84 148 Z"
          fill="none"
          stroke="#fc4c02"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M84 148 C62 110 88 64 146 62 C202 60 222 88 264 78"
          fill="none"
          stroke="#1db954"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="84" cy="148" r="5" fill="#1db954" />
        <circle cx="264" cy="78" r="4.5" fill="#f59e0b" />
        {/* HR Zone 1-5 bar */}
        <rect x="28" y="198" width="44" height="6" rx="3" fill="#64748b" />
        <rect x="76" y="198" width="96" height="6" rx="3" fill="#38bdf8" />
        <rect x="176" y="198" width="112" height="6" rx="3" fill="#1db954" />
        <rect x="292" y="198" width="54" height="6" rx="3" fill="#f59e0b" />
        <rect x="350" y="198" width="22" height="6" rx="3" fill="#ff3b5c" />
        <text x="28" y="226" fill="#94a3b8" fontSize="10" fontFamily="monospace">
          GPS · ZONE 1–5 · ACWR · 24 KM PLAN
        </text>
      </svg>
    </div>
  )
}

function PidLidarVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#081216]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_55%,rgba(224,173,39,0.14),transparent_55%)]" />
      <svg viewBox="0 0 400 250" className="h-full w-full" aria-hidden="true">
        {/* Curved lane borders */}
        <path d="M0 165 C120 165 180 88 300 88 L400 88" fill="none" stroke="rgba(148,163,184,0.3)" strokeWidth="1.5" />
        <path d="M0 215 C140 215 200 138 300 138 L400 138" fill="none" stroke="rgba(148,163,184,0.3)" strokeWidth="1.5" />
        {/* Target centerline */}
        <path d="M0 190 C130 190 190 113 300 113 L400 113" fill="none" stroke="#e0ad27" strokeDasharray="6 5" strokeWidth="1.8" />
        {/* 2D LiDAR raycast fan */}
        {[-52, -34, -18, -4, 10, 24, 38].map((deg) => {
          const rad = (deg * Math.PI) / 180
          const x2 = 132 + Math.cos(rad) * 110
          const y2 = 160 + Math.sin(rad) * 110
          return (
            <g key={deg}>
              <line x1="132" y1="160" x2={x2} y2={y2} stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.2" />
              <circle cx={x2} cy={y2} r="2.2" fill="#38bdf8" />
            </g>
          )
        })}
        {/* Autonomous vehicle marker */}
        <rect x="116" y="150" width="32" height="18" rx="4" transform="rotate(-18 132 159)" fill="#e0ad27" />
        <text x="24" y="232" fill="#94a3b8" fontSize="10" fontFamily="monospace">
          2D LIDAR · PID · PURE PURSUIT · ROS 2
        </text>
      </svg>
    </div>
  )
}

function DevTreeVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#081215]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_10%,rgba(20,74,88,0.45),transparent_65%),radial-gradient(circle_at_22%_50%,rgba(224,173,39,0.14),transparent_55%)]" />
      <svg viewBox="0 0 400 250" className="h-full w-full" aria-hidden="true">
        <defs>
          <pattern id="dtDots" width="18" height="18" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.9" fill="rgba(224,173,39,0.18)" />
          </pattern>
        </defs>
        <rect width="400" height="250" fill="url(#dtDots)" />
        {/* Bezier tree edges */}
        <path d="M108 125 C140 125 144 62 178 62" fill="none" stroke="#60a5fa" strokeOpacity="0.65" strokeWidth="1.6" />
        <path d="M108 125 C140 125 144 104 178 104" fill="none" stroke="#e0ad27" strokeOpacity="0.9" strokeWidth="2" />
        <path d="M108 125 C140 125 144 146 178 146" fill="none" stroke="#f87171" strokeOpacity="0.6" strokeWidth="1.6" />
        <path d="M108 125 C140 125 144 188 178 188" fill="none" stroke="#c084fc" strokeOpacity="0.6" strokeWidth="1.6" />
        {/* Level 2 edges */}
        <path d="M268 104 C290 104 294 82 316 82" fill="none" stroke="#e0ad27" strokeOpacity="0.72" strokeWidth="1.5" />
        <path d="M268 104 C290 104 294 122 316 122" fill="none" stroke="#34d399" strokeOpacity="0.65" strokeWidth="1.5" />
        <path d="M268 146 C290 146 294 162 316 162" fill="none" stroke="#f87171" strokeOpacity="0.6" strokeWidth="1.5" />
        {/* Root node */}
        <rect x="22" y="106" width="86" height="38" rx="8" fill="#0c1a1f" stroke="#e0ad27" strokeOpacity="0.75" strokeWidth="1.4" />
        <circle cx="34" cy="125" r="3" fill="#e0ad27" />
        <rect x="43" y="121" width="52" height="7" rx="3" fill="#f4f4f6" fillOpacity="0.85" />
        {/* Level 1 nodes */}
        {[
          { y: 48, color: '#60a5fa', dot: '#10b981' },
          { y: 90, color: '#e0ad27', dot: '#10b981', active: true },
          { y: 132, color: '#f87171', dot: '#f59e0b' },
          { y: 174, color: '#c084fc', dot: '#64748b' },
        ].map((n) => (
          <g key={n.y}>
            <rect
              x="178"
              y={n.y}
              width="90"
              height="28"
              rx="6"
              fill={n.active ? '#11252b' : '#0c1a1f'}
              stroke={n.active ? '#e0ad27' : 'rgba(255,255,255,0.14)'}
              strokeWidth={n.active ? '1.4' : '1'}
            />
            <rect x="179" y={n.y + 5} width="2.5" height="18" rx="1" fill={n.color} />
            <rect x="190" y={n.y + 11} width="54" height="6" rx="2.5" fill="#cbd5e1" fillOpacity="0.75" />
            <circle cx="256" cy={n.y + 14} r="3" fill={n.dot} />
          </g>
        ))}
        {/* Level 2 leaf nodes */}
        {[
          { y: 70, dot: '#10b981' },
          { y: 110, dot: '#f59e0b' },
          { y: 150, dot: '#10b981' },
        ].map((n) => (
          <g key={n.y}>
            <rect x="316" y={n.y} width="66" height="24" rx="5" fill="#0c1a1f" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
            <rect x="324" y={n.y + 9} width="38" height="5" rx="2" fill="#94a3b8" fillOpacity="0.75" />
            <circle cx="371" cy={n.y + 12} r="2.5" fill={n.dot} />
          </g>
        ))}
        <text x="24" y="230" fill="#e0ad27" fillOpacity="0.85" fontSize="10" fontFamily="monospace">
          DEVTREE · 8 BRANCHES · BEYOND VIBECODING
        </text>
      </svg>
    </div>
  )
}

function NeuralNetworkVisual() {
  const layers = [
    { x: 64, ys: [74, 124, 174] },
    { x: 156, ys: [52, 98, 144, 190] },
    { x: 248, ys: [58, 108, 158, 192] },
    { x: 336, ys: [94, 154] },
  ]
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#04060a]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_45%,rgba(116,212,228,0.2),transparent_70%),radial-gradient(circle_at_76%_30%,rgba(224,173,39,0.16),transparent_55%)]" />
      <svg viewBox="0 0 400 250" className="h-full w-full" aria-hidden="true">
        <defs>
          <pattern id="nnGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="400" height="250" fill="url(#nnGrid)" />

        {/* Subtle orbital ring */}
        <ellipse cx="200" cy="124" rx="154" ry="86" fill="none" stroke="rgba(116,212,228,0.12)" strokeDasharray="3 5" strokeWidth="1" />

        {/* Curved synapse filaments */}
        {layers.slice(0, -1).map((layer, lIdx) => {
          const next = layers[lIdx + 1]
          return layer.ys.map((y1, i) =>
            next.ys.map((y2, j) => {
              const hot = (lIdx === 0 && i === 1 && j === 1) || (lIdx === 1 && i === 1 && j === 1) || (lIdx === 2 && i === 1 && j === 0)
              const mx = (layer.x + next.x) / 2
              return (
                <path
                  key={`${lIdx}-${i}-${j}`}
                  d={`M ${layer.x} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${next.x} ${y2}`}
                  fill="none"
                  stroke={hot ? '#e0ad27' : '#74d4e4'}
                  strokeOpacity={hot ? 0.85 : 0.2}
                  strokeWidth={hot ? 1.8 : 0.9}
                />
              )
            })
          )
        })}

        {/* Travelling pulse dots */}
        <circle cx="110" cy="108" r="2.8" fill="#e0ad27" />
        <circle cx="202" cy="103" r="3" fill="#74d4e4" />
        <circle cx="292" cy="100" r="2.8" fill="#e0ad27" />

        {/* Neuron nodes */}
        {layers.map((layer, lIdx) =>
          layer.ys.map((y, idx) => {
            const active = (lIdx === 1 && idx === 1) || (lIdx === 2 && idx === 1) || (lIdx === 3 && idx === 0)
            return (
              <g key={`n-${lIdx}-${idx}`}>
                {active && (
                  <circle cx={layer.x} cy={y} r="11" fill="rgba(224,173,39,0.16)" />
                )}
                <circle
                  cx={layer.x}
                  cy={y}
                  r={active ? 6.2 : 4.8}
                  fill={active ? '#0d1b22' : '#081018'}
                  stroke={active ? '#e0ad27' : '#74d4e4'}
                  strokeWidth={active ? 1.8 : 1.2}
                />
                <circle
                  cx={layer.x}
                  cy={y}
                  r={active ? 2.4 : 1.6}
                  fill={active ? '#e0ad27' : '#74d4e4'}
                />
              </g>
            )
          })
        )}

        <text x="24" y="232" fill="#74d4e4" fillOpacity="0.9" fontSize="10" fontFamily="monospace">
          NEURAL NETWORK · 3D GLSL · LIVE BACKPROP
        </text>
      </svg>
    </div>
  )
}

function PdfStudioVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a0d12]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_0%,rgba(59,130,246,0.22),transparent_70%),radial-gradient(circle_at_78%_72%,rgba(224,173,39,0.14),transparent_55%)]" />
      <svg viewBox="0 0 400 250" className="h-full w-full" aria-hidden="true">
        <defs>
          <pattern id="pdfGrid" width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M22 0H0V22" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="400" height="250" fill="url(#pdfGrid)" />

        {/* Page Card 1 */}
        <g transform="translate(46 46)">
          <rect width="84" height="114" rx="8" fill="#12161f" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
          <rect x="12" y="14" width="38" height="6" rx="3" fill="#e2e8f0" fillOpacity="0.8" />
          <rect x="12" y="28" width="60" height="4" rx="2" fill="#64748b" fillOpacity="0.65" />
          <rect x="12" y="38" width="52" height="4" rx="2" fill="#64748b" fillOpacity="0.55" />
          <rect x="12" y="54" width="60" height="36" rx="4" fill="rgba(59,130,246,0.12)" stroke="rgba(59,130,246,0.35)" strokeWidth="1" />
          <text x="12" y="104" fill="#94a3b8" fontSize="8" fontFamily="monospace">01 · A4</text>
        </g>

        {/* Active Dragged / Cropped Page Card 2 */}
        <g transform="translate(154 34)">
          <rect width="92" height="124" rx="9" fill="#141b26" stroke="#e0ad27" strokeOpacity="0.85" strokeWidth="1.6" />
          {/* Crop corner brackets */}
          <path d="M12 24 V16 H20 M80 24 V16 H72 M12 88 V96 H20 M80 88 V96 H72" fill="none" stroke="#e0ad27" strokeWidth="1.5" />
          <rect x="20" y="24" width="52" height="64" rx="3" fill="rgba(224,173,39,0.08)" stroke="rgba(224,173,39,0.35)" strokeDasharray="3 3" strokeWidth="1" />
          <rect x="28" y="36" width="36" height="5" rx="2" fill="#f4f4f6" fillOpacity="0.85" />
          <rect x="28" y="48" width="30" height="4" rx="2" fill="#cbd5e1" fillOpacity="0.55" />
          <rect x="28" y="58" width="34" height="4" rx="2" fill="#cbd5e1" fillOpacity="0.45" />
          <text x="14" y="113" fill="#e0ad27" fontSize="8.5" fontFamily="monospace" fontWeight="700">02 · CROP</text>
        </g>

        {/* Page Card 3 */}
        <g transform="translate(270 46)">
          <rect width="84" height="114" rx="8" fill="#12161f" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
          <rect x="12" y="16" width="60" height="44" rx="4" fill="rgba(16,185,129,0.1)" stroke="rgba(16,185,129,0.35)" strokeWidth="1" />
          <circle cx="28" cy="34" r="5" fill="#34d399" fillOpacity="0.6" />
          <path d="M16 54 L34 38 L48 48 L58 40 L68 54 Z" fill="#34d399" fillOpacity="0.3" />
          <rect x="12" y="72" width="54" height="4" rx="2" fill="#64748b" fillOpacity="0.6" />
          <rect x="12" y="82" width="42" height="4" rx="2" fill="#64748b" fillOpacity="0.45" />
          <text x="12" y="104" fill="#94a3b8" fontSize="8" fontFamily="monospace">03 · HEIC</text>
        </g>

        {/* Merge flow arrows */}
        <path d="M134 102 H149 M250 102 H265" stroke="#e0ad27" strokeOpacity="0.7" strokeWidth="1.5" strokeDasharray="3 2" />

        {/* Local Privacy Pill */}
        <rect x="46" y="176" width="166" height="24" rx="6" fill="rgba(16,185,129,0.09)" stroke="rgba(16,185,129,0.35)" strokeWidth="1" />
        <circle cx="58" cy="188" r="3" fill="#10b981" />
        <text x="68" y="191" fill="#a7f3d0" fontSize="8.5" fontFamily="monospace">
          100% LOCAL · ZERO UPLOAD
        </text>

        <text x="24" y="232" fill="#e0ad27" fillOpacity="0.88" fontSize="10" fontFamily="monospace">
          PDF STUDIO · MERGE · CROP · FILTER · COMPRESS
        </text>
      </svg>
    </div>
  )
}

function Mc816Visual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#091117]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_0%,rgba(22,86,102,0.42),transparent_70%),radial-gradient(circle_at_24%_68%,rgba(224,173,39,0.16),transparent_55%)]" />
      <svg viewBox="0 0 400 250" className="h-full w-full" aria-hidden="true">
        <defs>
          <pattern id="mc816Grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="400" height="250" fill="url(#mc816Grid)" />

        {/* System Bus Traces (Address / Data / Control) */}
        <path d="M168 92 H242 M168 112 H242 M168 132 H242" stroke="#e0ad27" strokeOpacity="0.65" strokeWidth="1.6" />
        <path d="M126 160 V192 H276 V162" fill="none" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.4" />
        <path d="M294 112 H356" stroke="#34d399" strokeOpacity="0.55" strokeWidth="1.4" />
        <circle cx="205" cy="92" r="2.8" fill="#e0ad27" />
        <circle cx="222" cy="112" r="2.8" fill="#38bdf8" />
        <circle cx="190" cy="132" r="2.8" fill="#34d399" />

        {/* CPU Package */}
        <rect x="44" y="64" width="124" height="96" rx="10" fill="#0d1b22" stroke="#e0ad27" strokeOpacity="0.82" strokeWidth="1.5" />
        {/* CPU Pins */}
        {[78, 96, 114, 132, 148].map((py) => (
          <g key={py}>
            <line x1="36" y1={py} x2="44" y2={py} stroke="#e0ad27" strokeOpacity="0.55" strokeWidth="2" />
            <line x1="168" y1={py} x2="174" y2={py} stroke="#e0ad27" strokeOpacity="0.55" strokeWidth="2" />
          </g>
        ))}
        <text x="58" y="88" fill="#e0ad27" fontSize="10" fontFamily="monospace" fontWeight="700">
          MC-816 CPU
        </text>
        <rect x="58" y="98" width="44" height="20" rx="4" fill="rgba(224,173,39,0.12)" stroke="rgba(224,173,39,0.4)" strokeWidth="1" />
        <text x="68" y="111" fill="#f4f4f6" fontSize="8.5" fontFamily="monospace">
          ALU
        </text>
        <rect x="110" y="98" width="44" height="20" rx="4" fill="rgba(56,189,248,0.12)" stroke="rgba(56,189,248,0.4)" strokeWidth="1" />
        <text x="118" y="111" fill="#cbd5e1" fontSize="8.5" fontFamily="monospace">
          PIPE
        </text>
        <rect x="58" y="126" width="96" height="20" rx="4" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <text x="66" y="139" fill="#94a3b8" fontSize="8" fontFamily="monospace">
          R0..R3 · PC · SP
        </text>

        {/* RAM + L1 Cache */}
        <rect x="242" y="54" width="114" height="44" rx="7" fill="#0c1a1f" stroke="rgba(56,189,248,0.45)" strokeWidth="1.2" />
        <text x="254" y="73" fill="#38bdf8" fontSize="9" fontFamily="monospace" fontWeight="600">
          1 KB RAM · L1
        </text>
        <text x="254" y="87" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">
          MMU · DMA · IRQ
        </text>

        {/* GPU / Micro-OS Monitor Block */}
        <rect x="242" y="110" width="114" height="52" rx="7" fill="#0c1a1f" stroke="rgba(52,211,153,0.45)" strokeWidth="1.2" />
        <text x="254" y="129" fill="#34d399" fontSize="9" fontFamily="monospace" fontWeight="600">
          16×16 GPU
        </text>
        <text x="254" y="143" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">
          MICRO-OS · VRAM
        </text>
        {/* Tiny pixel matrix accent */}
        {[0, 1, 2, 3].map((c) => (
          <rect
            key={c}
            x={320 + c * 7}
            y={122}
            width="5"
            height="5"
            rx="1"
            fill={c % 2 === 0 ? '#34d399' : '#e0ad27'}
            fillOpacity={c === 1 ? 0.9 : 0.45}
          />
        ))}

        {/* ROM / Disk Pill */}
        <rect x="44" y="178" width="106" height="28" rx="6" fill="#0c1a1f" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
        <text x="55" y="195" fill="#cbd5e1" fontSize="8" fontFamily="monospace">
          BIOS ROM · 4KB DISK
        </text>

        <text x="24" y="232" fill="#e0ad27" fillOpacity="0.88" fontSize="10" fontFamily="monospace">
          MC-816 · 8-BIT CPU · ASSEMBLY · MICRO-OS
        </text>
      </svg>
    </div>
  )
}

export function ProjectVisual({
  projectId,
  visualType,
  image,
  imageAlt,
  className = '',
}: {
  projectId: string
  visualType?: 'image' | 'datastream' | 'topography'
  image?: string
  imageAlt?: string
  className?: string
}) {
  if (visualType === 'image' && image) {
    return (
      <img
        src={image}
        alt={imageAlt || projectId}
        className={`h-full w-full object-cover ${className}`}
      />
    )
  }

  switch (projectId) {
    case 'neural-network':
      return <NeuralNetworkVisual />
    case 'pdf-studio':
      return <PdfStudioVisual />
    case 'mc-816':
      return <Mc816Visual />
    case 'devtree':
      return <DevTreeVisual />
    case '3d-engine':
      return <Engine3DVisual />
    case 'wind-tunnel':
      return <WindTunnelVisual />
    case 'optics-lab':
      return <OpticsLabVisual />
    case 'faiz-enflasyon':
      return <FaizEnflasyonVisual />
    case 'run-lab':
      return <RunLabVisual />
    case 'pid-lidar':
      return <PidLidarVisual />
    default:
      return visualType === 'datastream' ? (
        <DataStreamVisual />
      ) : (
        <TopographyVisual />
      )
  }
}
