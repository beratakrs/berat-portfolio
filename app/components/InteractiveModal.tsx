'use client'

import { ExternalLink, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { InteractiveDemo } from 'app/lib/interactive'
import { useLanguage } from './language-provider'

export function InteractiveModal({
  demo,
  onClose,
}: {
  demo: InteractiveDemo | null
  onClose: () => void
}) {
  const { locale } = useLanguage()
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    setLoaded(false)
  }, [demo?.slug])

  useEffect(() => {
    if (!demo) return
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [demo, onClose])

  if (!demo) return null

  const title = locale === 'en' ? demo.titleEn : demo.title
  const kicker = locale === 'en' ? demo.kickerEn : demo.kicker
  const caption = locale === 'en' ? demo.captionEn : demo.caption

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 backdrop-blur-md sm:p-4 lg:p-6"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex h-[94vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-white/[0.11] bg-[#0e0e11] shadow-[0_36px_110px_-24px_rgba(0,0,0,0.95)]"
      >
        {/* Top editorial bar (Barış Özcan reference) */}
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#131210] px-5 py-3.5 sm:px-6">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#e0ad27]">
              {kicker}
            </p>
            <h2 className="mt-0.5 truncate font-editorial text-lg font-bold tracking-tight text-[#F4F2EE] sm:text-xl">
              {title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <a
              href={`/interaktif/${demo.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-[#D2D6DF] transition-colors hover:border-[#e0ad27]/60 hover:text-[#F2C13D]"
            >
              <span>{locale === 'en' ? 'Open in new tab' : 'Yeni sekmede'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label={locale === 'en' ? 'Close interactive view' : 'Kapat'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-[#D2D6DF] transition-colors hover:border-white/[0.25] hover:bg-white/[0.1] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Subtle mobile-only hint for dense desktop labs */}
        <div className="shrink-0 border-b border-white/[0.06] bg-[#171510] px-4 py-2 text-center font-mono text-[11px] text-[#e0ad27] sm:hidden">
          {locale === 'en'
            ? 'Tip: Landscape or desktop screen recommended for full controls.'
            : 'İpucu: Rahat kontrol için yatay ekran veya bilgisayar önerilir.'}
        </div>

        {/* Live interactive stage */}
        <div className="relative flex-1 bg-[#0e0e11]">
          {!loaded && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-[#9C9A94]">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#e0ad27]/30 border-t-[#e0ad27]" />
              <span className="font-mono text-xs">
                {locale === 'en' ? 'Loading interactive lab...' : 'İnteraktif laboratuvar yükleniyor...'}
              </span>
            </div>
          )}
          <iframe
            src={demo.embedUrl}
            title={title}
            onLoad={() => setLoaded(true)}
            className="h-full w-full border-0 bg-[#0e0e11]"
          />
        </div>

        {/* Bottom editorial guide caption */}
        <footer className="shrink-0 border-t border-white/[0.08] bg-[#131210] px-5 py-3 text-xs leading-relaxed text-[#B8B5AE] sm:px-6 sm:text-[13px]">
          {caption}
        </footer>
      </div>
    </div>
  )
}
