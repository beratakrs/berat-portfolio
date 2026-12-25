'use client'

import type { AboutContent } from 'app/lib/content'
import { useLanguage } from './language-provider'

export function AboutSection({ about }: { about: AboutContent }) {
  const { locale } = useLanguage()

  const kicker =
    locale === 'en' ? about.kickerEn || about.kicker : about.kicker
  const title = locale === 'en' ? about.titleEn || about.title : about.title
  const intro = locale === 'en' ? about.introEn || about.intro : about.intro
  const body = locale === 'en' ? about.bodyEn || about.body : about.body

  return (
    <section
      id="hakkimda"
      className="border-t border-white/[0.08] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <p className="font-mono text-xs font-medium text-[#F2B705]">
              {kicker}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#F4F4F6] sm:text-4xl">
              {title}
            </h2>
          </div>
          <div className="space-y-5 lg:col-span-7">
            <p className="text-base leading-[1.8] text-[#D2D6DF] sm:text-lg">
              {intro}
            </p>
            <p className="text-sm leading-[1.8] text-[#A1A6B2] sm:text-base">
              {body}
            </p>
          </div>
        </div>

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
                className="rounded-2xl border border-white/[0.08] bg-[#111318] p-6 transition-colors hover:border-white/[0.18]"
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
