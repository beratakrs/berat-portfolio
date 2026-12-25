'use client'

import { UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

export function PrinciplesSection() {
  const { locale } = useLanguage()
  const principles = UI_COPY[locale].principles

  return (
    <section id="yaklasim" className="py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="font-mono text-xs font-medium text-[#F2B705]">
              {principles.kicker}
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#F4F4F6] sm:text-4xl lg:text-5xl">
              {principles.title}
            </h1>
            <p className="mt-5 max-w-lg leading-relaxed text-[#A1A6B2]">
              {principles.description}
            </p>
          </div>
          <div className="lg:col-span-7">
            {principles.items.map((item) => (
              <article
                key={item.number}
                className="grid gap-4 border-t border-white/[0.08] py-7 sm:grid-cols-[64px_1fr]"
              >
                <span className="font-mono text-sm text-[#F2B705]">
                  {item.number}
                </span>
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#F4F4F6]">
                    {item.title}
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#A1A6B2]">
                    {item.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function ExperienceSection() {
  const { locale } = useLanguage()
  const experience = UI_COPY[locale].experience

  return (
    <section id="deneyim" className="py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="font-mono text-xs font-medium text-[#F2B705]">
              {experience.kicker}
            </p>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#F4F4F6] sm:text-4xl lg:text-5xl">
              {experience.title}
            </h1>
          </div>
          <div className="lg:col-span-8">
            {experience.items.map((item) => (
              <article
                key={item.period + item.role}
                className="grid gap-3 border-t border-white/[0.08] py-7 sm:grid-cols-[150px_1fr]"
              >
                <p className="font-mono text-xs text-[#F2B705]">
                  {item.period}
                </p>
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">
                    {item.role}
                  </h2>
                  <p className="mt-1 text-sm text-[#9298A6]">{item.company}</p>
                  <p className="mt-3 text-sm leading-relaxed text-[#A1A6B2]">
                    {item.summary}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function PrinciplesAndExperience() {
  return (
    <>
      <PrinciplesSection />
      <ExperienceSection />
    </>
  )
}
