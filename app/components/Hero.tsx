'use client'

import { ArrowDownRight } from 'lucide-react'
import Link from 'next/link'
import { HERO_MEDIA } from 'app/data/projects'
import type { HeroContent } from 'app/lib/content'
import { UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

export function Hero({ hero }: { hero?: HeroContent }) {
  const { locale } = useLanguage()
  const t = UI_COPY[locale].hero

  const headline =
    locale === 'en'
      ? hero?.headlineEn || t.defaultHeadline
      : hero?.headline || t.defaultHeadline
  const description =
    locale === 'en'
      ? hero?.descriptionEn || t.defaultDescription
      : hero?.description || t.defaultDescription
  const image = hero?.image ?? HERO_MEDIA.image
  const alt = hero?.alt ?? HERO_MEDIA.alt
  const captionKicker =
    locale === 'en'
      ? hero?.captionKickerEn || t.defaultCaptionKicker
      : hero?.captionKicker || t.defaultCaptionKicker
  const captionTitle =
    locale === 'en'
      ? hero?.captionTitleEn || t.defaultCaptionTitle
      : hero?.captionTitle || t.defaultCaptionTitle

  return (
    <section id="ust" className="relative pt-6 pb-12 sm:pt-8 sm:pb-16 lg:pt-10 lg:pb-16">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-between lg:col-span-6 lg:py-1">
            <div>
              <div className="animate-settle flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#A1A6B2]">
                <span>{t.tags[0]}</span>
                <span className="text-[#565C6B]">·</span>
                <span>{t.tags[1]}</span>
                <span className="text-[#565C6B]">·</span>
                <span>{t.tags[2]}</span>
              </div>
              <h1 className="animate-settle-delay-1 mt-4 max-w-2xl font-display text-[clamp(2.2rem,3.9vw,3.85rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F4F4F6]">
                {headline}
              </h1>
              <p className="animate-settle-delay-2 mt-5 max-w-[54ch] text-[15px] leading-[1.7] text-[#A1A6B2] sm:text-base">
                {description}
              </p>
            </div>
            <div className="animate-settle-delay-3 mt-7 flex flex-wrap items-center gap-4">
              <Link
                href="/projeler"
                className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-xl bg-[#F2B705] px-6 py-2.5 text-sm font-semibold text-[#08090B] transition-colors hover:bg-[#F7C948]"
              >
                {t.exploreProjects}
                <ArrowDownRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
              </Link>
            </div>
          </div>
          <div className="animate-settle-delay-2 lg:col-span-6">
            <div className="bento-spotlight group relative h-[320px] w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111318] sm:h-[380px] lg:h-full lg:min-h-[420px] lg:max-h-[540px]">
              <img
                src={image}
                alt={alt}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090B]/95 via-[#08090B]/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7">
                <p className="font-mono text-xs text-[#F2B705]">
                  {captionKicker}
                </p>
                <p className="mt-1.5 max-w-md font-display text-lg font-medium leading-snug text-[#F4F4F6] sm:text-xl">
                  {captionTitle}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
