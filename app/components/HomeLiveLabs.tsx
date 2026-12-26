'use client'

import { ArrowRight, Play } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { INTERACTIVE_DEMOS, type InteractiveDemo } from 'app/lib/interactive'
import { ProjectVisual } from './BentoVisuals'
import { InteractiveModal } from './InteractiveModal'
import { useLanguage } from './language-provider'

const FEATURED_SLUGS = ['3d-engine', 'wind-tunnel', 'optics-lab']

export function HomeLiveLabs() {
  const { locale } = useLanguage()
  const [activeDemo, setActiveDemo] = useState<InteractiveDemo | null>(null)

  const featured = FEATURED_SLUGS.map((slug) =>
    INTERACTIVE_DEMOS.find((d) => d.slug === slug)
  ).filter((d): d is InteractiveDemo => Boolean(d))

  if (featured.length === 0) return null

  return (
    <>
      <section className="border-t border-white/[0.08] py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0ad27]">
                {locale === 'en'
                  ? `Interactive · ${INTERACTIVE_DEMOS.length} Live Labs`
                  : `İnteraktif · ${INTERACTIVE_DEMOS.length} Canlı Laboratuvar`}
              </p>
              <h2 className="mt-2 font-editorial text-2xl font-bold tracking-[-0.02em] text-[#F4F2EE] sm:text-3xl">
                {locale === 'en'
                  ? 'Try directly in your browser.'
                  : 'Tarayıcıda doğrudan dene.'}
              </h2>
            </div>

            <Link
              href="/projeler"
              className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#A1A6B2] transition-colors hover:text-[#F2C13D]"
            >
              <span>
                {locale === 'en' ? 'All projects' : 'Tüm projeler'}
              </span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-x-7 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((demo) => {
              const title = locale === 'en' ? demo.titleEn : demo.title
              const kicker = locale === 'en' ? demo.kickerEn : demo.kicker

              return (
                <button
                  key={demo.slug}
                  type="button"
                  onClick={() => setActiveDemo(demo)}
                  className="group flex flex-col text-left focus-visible:outline-none"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[10px] bg-black/35 ring-1 ring-inset ring-white/[0.09]">
                    <div className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                      <ProjectVisual projectId={demo.projectId} />
                    </div>
                  </div>
                  <p className="mt-3.5 font-mono text-[11px] text-[#8E94A0]">
                    {kicker}
                  </p>
                  <h3 className="mt-1.5 font-editorial text-[1.1rem] font-bold leading-snug text-[#F4F2EE] transition-colors group-hover:text-[#F2C13D]">
                    {title}
                  </h3>
                  <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#e0ad27] transition-colors group-hover:text-[#f8d878]">
                    <Play className="h-3 w-3 fill-current" />
                    <span>{locale === 'en' ? 'Try Live' : 'Canlı Dene'}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <InteractiveModal
        demo={activeDemo}
        onClose={() => setActiveDemo(null)}
      />
    </>
  )
}
