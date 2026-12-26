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
    <section className="mx-auto flex w-full max-w-[1440px] flex-col px-3 pb-10 pt-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <Link
              href="/projeler"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A6B2] transition-colors hover:text-[#F2C13D]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{locale === 'en' ? 'Back to Projects' : 'Projelere Dön'}</span>
            </Link>
            <span className="text-[#4B5160]">·</span>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#e0ad27]">
              {kicker}
            </span>
          </div>
          <h1 className="mt-1.5 font-editorial text-2xl font-bold tracking-tight text-[#F4F2EE] sm:text-3xl">
            {title}
          </h1>
        </div>

        <a
          href={demo.embedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-[#D2D6DF] transition-colors hover:border-[#e0ad27]/60 hover:text-[#F2C13D]"
        >
          <span>{locale === 'en' ? 'Full viewport' : 'Tam ekran'}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="mb-3 rounded-lg border border-[#e0ad27]/25 bg-[#e0ad27]/10 px-3.5 py-2 text-center font-mono text-[11px] text-[#f2c13d] sm:hidden">
        {locale === 'en'
          ? 'Tip: Landscape or desktop screen recommended for full controls.'
          : 'İpucu: Rahat kontrol için yatay ekran veya bilgisayar önerilir.'}
      </div>

      <div className="relative h-[78vh] min-h-[560px] w-full overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0e0e11] shadow-[0_28px_80px_-28px_rgba(0,0,0,0.9)]">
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
