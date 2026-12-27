'use client'

import { ArrowLeft, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import type { InteractiveDemo } from 'app/lib/interactive'
import { useLanguage } from './language-provider'

export function InteractivePageClient({ demo }: { demo: InteractiveDemo }) {
  const { locale } = useLanguage()
  const [loaded, setLoaded] = useState(false)

  const title = locale === 'en' ? demo.titleEn : demo.title
  const kicker = locale === 'en' ? demo.kickerEn : demo.kicker
  const caption = locale === 'en' ? demo.captionEn : demo.caption

  return (
    <section className="mx-auto flex w-full max-w-[1440px] flex-col px-1.5 pb-6 pt-2 sm:px-6 sm:pb-10 sm:pt-4 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 sm:gap-4 sm:pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/projeler"
              className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#A1A6B2] transition-colors hover:text-[#F2C13D]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{locale === 'en' ? 'Back to Projects' : 'Projelere Dön'}</span>
            </Link>
            <span className="hidden text-[#4B5160] sm:inline">·</span>
            <span className="hidden truncate font-mono text-[11px] uppercase tracking-[0.14em] text-[#e0ad27] sm:inline">
              {kicker}
            </span>
          </div>
          <h1 className="mt-1 truncate font-editorial text-lg font-bold tracking-tight text-[#F4F2EE] sm:mt-1.5 sm:text-3xl">
            {title}
          </h1>
        </div>

        <a
          href={demo.embedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.12] px-2.5 py-1.5 text-xs font-medium text-[#D2D6DF] transition-colors hover:border-[#e0ad27]/60 hover:text-[#F2C13D] sm:px-3"
        >
          <span>{locale === 'en' ? 'Full viewport' : 'Tam ekran'}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="relative h-[82dvh] min-h-[520px] w-full overflow-hidden rounded-xl border border-white/[0.1] bg-[#0e0e11] shadow-[0_28px_80px_-28px_rgba(0,0,0,0.9)] sm:h-[78vh] sm:min-h-[560px] sm:rounded-2xl">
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

      <p className="mt-4 max-w-4xl text-xs leading-relaxed text-[#A1A6B2] sm:text-sm">
        {caption}
      </p>
    </section>
  )
}
