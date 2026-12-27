'use client'

import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import type { AboutContent } from 'app/lib/content'
import { useLanguage } from './language-provider'

export function AboutSection({ about }: { about: AboutContent }) {
  const { locale } = useLanguage()

  const kicker =
    locale === 'en' ? about.kickerEn || about.kicker : about.kicker
  const title = locale === 'en' ? about.titleEn || about.title : about.title
  const intro = locale === 'en' ? about.introEn || about.intro : about.intro
  const body = locale === 'en' ? about.bodyEn || about.body : about.body
  const nowItems = about.nowItems || []

  return (
    <section
      id="hakkimda"
      className="border-t border-white/[0.08] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0ad27]">
              {kicker}
            </p>
            <h2 className="mt-3 font-editorial text-3xl font-bold tracking-[-0.02em] text-[#F4F2EE] sm:text-4xl">
              {title}
            </h2>
          </div>
          <div className="space-y-5 lg:col-span-7">
            <p className="font-reading text-base leading-[1.8] text-[#DEDAD2] sm:text-[17.5px]">
              {intro}
            </p>
            <p className="font-reading text-[15px] leading-[1.8] text-[#B8B5AE] sm:text-[16px]">
              {body}
            </p>
          </div>
        </div>

        {/* Minimalist "Şu An / Now" live status */}
        {nowItems.length > 0 && (
          <div className="mt-14 border-t border-white/[0.08] pt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#e0ad27] opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#e0ad27]" />
                </span>
                <span className="font-mono text-xs uppercase tracking-[0.14em] text-[#e0ad27]">
                  {locale === 'en' ? 'Now' : 'Şu An'}
                </span>
              </div>
              {about.nowUpdatedAt && (
                <span className="font-mono text-xs text-[#7A7F8C]">
                  {about.nowUpdatedAt}
                </span>
              )}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-3">
              {nowItems.map((item) => {
                const itemLabel =
                  locale === 'en' ? item.labelEn || item.label : item.label
                const itemValue =
                  locale === 'en' ? item.valueEn || item.value : item.value
                const isExternal = Boolean(
                  item.href && item.href.startsWith('http')
                )

                const content = (
                  <>
                    <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#7A7F8C]">
                      {itemLabel}
                    </p>
                    <p className="mt-1.5 inline-flex items-baseline gap-1.5 text-sm font-medium leading-relaxed text-[#ECE9E2] transition-colors group-hover:text-[#F2C13D]">
                      <span>{itemValue}</span>
                      {item.href && (
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8B8F9A] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#F2C13D]" />
                      )}
                    </p>
                  </>
                )

                if (item.href && isExternal) {
                  return (
                    <a
                      key={item.label + item.value}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group block border-t border-white/[0.06] pt-4"
                    >
                      {content}
                    </a>
                  )
                }

                if (item.href) {
                  return (
                    <Link
                      key={item.label + item.value}
                      href={item.href}
                      className="group block border-t border-white/[0.06] pt-4"
                    >
                      {content}
                    </Link>
                  )
                }

                return (
                  <div
                    key={item.label + item.value}
                    className="border-t border-white/[0.06] pt-4"
                  >
                    {content}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3">
          {about.focusAreas.map((area, index) => {
            const areaTitle =
              locale === 'en' ? area.titleEn || area.title : area.title
            const areaDesc =
              locale === 'en'
                ? area.descriptionEn || area.description
                : area.description

            return (
              <article
                key={area.title}
                className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-6 transition-colors hover:border-white/[0.16]"
              >
                <span className="font-mono text-xs text-[#F2B705]">
                  {String(index + 1).padStart(2, '0')}.
                </span>
                <h3 className="mt-3 font-display text-lg font-semibold text-[#F4F4F6]">
                  {areaTitle}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#A1A6B2]">
                  {areaDesc}
                </p>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
