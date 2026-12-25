'use client'

import { UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

export function MarqueeRibbon() {
  const { locale } = useLanguage()
  const items = UI_COPY[locale].marquee

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden border-y border-white/[0.08] bg-[#0B0C10] py-4 select-none"
    >
      <div className="animate-marquee flex w-max items-center gap-8">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex items-center gap-8">
            {items.map((item) => (
              <div key={`${copy}-${item}`} className="flex items-center gap-8">
                <span className="text-sm font-medium tracking-wide text-[#888E9C] whitespace-nowrap">
                  {item}
                </span>
                <span className="text-xs text-[#F2B705]/60">·</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
