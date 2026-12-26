import { ImageResponse } from 'next/og'
import { baseUrl } from 'app/sitemap'

const ROOM_PALETTES: Record<
  string,
  { bg: string; glow: string; accent: string }
> = {
  home: { bg: '#0b0e14', glow: '#1e2c48', accent: '#e0ad27' },
  projects: { bg: '#081215', glow: '#123842', accent: '#e0ad27' },
  experience: { bg: '#12100e', glow: '#3a2e22', accent: '#e0ad27' },
  goals: { bg: '#0a130e', glow: '#183a27', accent: '#e0ad27' },
  blog: { bg: '#12130e', glow: '#36381e', accent: '#e0ad27' },
  'article-dusunceler': { bg: '#1c0e12', glow: '#541a28', accent: '#f2c13d' },
  'article-teknoloji': { bg: '#0c111e', glow: '#1c2e5a', accent: '#f2c13d' },
  'article-muhendislik': { bg: '#091418', glow: '#143e4a', accent: '#f2c13d' },
  'article-inceleme': { bg: '#170f1c', glow: '#462056', accent: '#f2c13d' },
}

export function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const title =
    searchParams.get('title')?.slice(0, 110) ||
    'Berat Akarsu — Yazılım Geliştirici'
  const subtitle = searchParams.get('subtitle')?.slice(0, 170) || ''
  const kicker = searchParams.get('kicker')?.slice(0, 48) || 'PORTFOLYO'
  const roomKey = searchParams.get('room') || 'home'
  const palette = ROOM_PALETTES[roomKey] || ROOM_PALETTES.home

  const displayHost = baseUrl.replace(/^https?:\/\//, '')

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          backgroundColor: palette.bg,
          backgroundImage: `radial-gradient(circle at 82% 14%, ${palette.glow} 0%, transparent 58%)`,
          color: '#F4F2EE',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            <div
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '999px',
                backgroundColor: palette.accent,
              }}
            />
            <span
              style={{
                fontSize: '24px',
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#F4F2EE',
              }}
            >
              BERAT AKARSU
            </span>
          </div>

          <span
            style={{
              fontSize: '16px',
              fontWeight: 600,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: palette.accent,
            }}
          >
            {kicker}
          </span>
        </div>

        {/* Center editorial block */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '22px',
            maxWidth: '980px',
          }}
        >
          <div
            style={{
              width: '56px',
              height: '3px',
              backgroundColor: palette.accent,
            }}
          />
          <h1
            style={{
              margin: 0,
              fontSize: title.length > 52 ? '52px' : '64px',
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: '-0.03em',
              color: '#F4F2EE',
            }}
          >
            {title}
          </h1>
          {subtitle ? (
            <p
              style={{
                margin: 0,
                fontSize: '24px',
                lineHeight: 1.45,
                color: '#B8B5AE',
                maxWidth: '880px',
              }}
            >
              {subtitle}
            </p>
          ) : null}
        </div>

        {/* Bottom strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            paddingTop: '24px',
            borderTop: '1px solid rgba(244, 242, 238, 0.14)',
            fontSize: '18px',
            color: '#9C9A94',
          }}
        >
          <span>Full-stack Web · Otonom Sistemler · Yazılar</span>
          <span style={{ color: palette.accent, fontWeight: 600 }}>
            {displayHost}
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  )
}
