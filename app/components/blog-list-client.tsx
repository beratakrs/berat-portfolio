'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { ArticleCategory } from 'app/blog/utils'
import { formatLocalizedDate, UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

export interface BlogPostSummary {
  slug: string
  title: string
  publishedAt: string
  summary: string
  category: ArticleCategory
  image?: string
  readingMinutes: number
}

type CategoryFilter = 'all' | ArticleCategory

const CATEGORY_TABS: CategoryFilter[] = [
  'all',
  'Düşünceler',
  'Teknoloji',
  'Mühendislik',
  'İnceleme',
]

export function BlogPageClient({ posts }: { posts: BlogPostSummary[] }) {
  const { locale } = useLanguage()
  const t = UI_COPY[locale].blog
  const [activeTab, setActiveTab] = useState<CategoryFilter>('all')

  const filtered =
    activeTab === 'all'
      ? posts
      : posts.filter((post) => post.category === activeTab)

  const activeHeading =
    activeTab === 'all' ? t.allFilter : t.categoryLabels[activeTab]

  return (
    <section className="mx-auto max-w-[1200px] px-5 py-14 sm:px-8 sm:py-20 lg:px-10">
      <div className="max-w-3xl">
        <h1 className="font-editorial text-5xl font-bold tracking-tight text-[#F4F2EE] sm:text-6xl">
          {t.title}
        </h1>
        <p className="mt-5 font-reading text-base leading-[1.8] text-[#B8B5AE] sm:text-lg">
          {t.description}
        </p>
      </div>

      {/* Category tabs — minimal underline bar */}
      <div
        role="tablist"
        aria-label={t.title}
        className="mt-12 flex flex-wrap items-center gap-x-7 gap-y-2 border-b border-white/[0.08]"
      >
        {CATEGORY_TABS.map((tab) => {
          const isActive = activeTab === tab
          const label = tab === 'all' ? t.allFilter : t.categoryLabels[tab]

          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab)}
              className={`relative pb-3.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'text-[#F4F2EE]'
                  : 'text-[#8B8F9A] hover:text-[#D2D6DF]'
              }`}
            >
              {label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#F2B705]"
                />
              )}
            </button>
          )
        })}
      </div>

      <div className="mt-10 flex items-baseline gap-3">
        <h2 className="font-brand text-2xl uppercase tracking-[0.04em] text-[#F4F2EE] sm:text-3xl">
          {activeHeading}
        </h2>
        <span className="text-xs text-[#8B8F9A]">
          {filtered.length} {t.articleUnit}
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="mt-10 font-reading text-base text-[#9298A6]">{t.empty}</p>
      ) : (
        <div className="mt-7 grid grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((post) => {
            const categoryLabel =
              t.categoryLabels[post.category] || post.category

            return (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="group flex flex-col"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/[0.07] bg-[#111318]">
                  {post.image ? (
                    <>
                      <img
                        src={post.image}
                        alt={post.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090B]/45 via-transparent to-transparent opacity-80 transition-opacity group-hover:opacity-50" />
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col justify-end bg-gradient-to-br from-[#161922] via-[#111318] to-[#08090B] p-5">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#F2B705]">
                        {categoryLabel}
                      </span>
                      <p className="mt-2 line-clamp-2 font-editorial text-lg font-bold text-[#F4F2EE]/90">
                        {post.title}
                      </p>
                    </div>
                  )}
                </div>

                <h3 className="mt-4 font-editorial text-lg font-bold leading-snug tracking-tight text-[#F4F2EE] transition-colors group-hover:text-[#F8D878] sm:text-[19px]">
                  {post.title}
                </h3>

                <p className="mt-2 text-xs text-[#8B8F9A]">
                  <span>{categoryLabel}</span>
                  <span className="mx-1.5 text-[#565C6B]">·</span>
                  <span>{formatLocalizedDate(post.publishedAt, locale)}</span>
                </p>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}
