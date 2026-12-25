'use client'

import Link from 'next/link'
import { formatLocalizedDate, UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

export interface BlogPostSummary {
  slug: string
  title: string
  publishedAt: string
}

export function BlogPageClient({ posts }: { posts: BlogPostSummary[] }) {
  const { locale } = useLanguage()
  const t = UI_COPY[locale].blog

  return (
    <section className="mx-auto max-w-3xl px-5 py-20 sm:px-8">
      <p className="text-xs font-medium text-[#F2B705]">{t.kicker}</p>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[#F4F4F6]">
        {t.title}
      </h1>
      <p className="mt-4 mb-10 max-w-xl leading-relaxed text-[#A1A6B2]">
        {t.description}
      </p>
      {posts.length === 0 ? (
        <p className="text-sm text-[#A1A6B2]">{t.empty}</p>
      ) : (
        <div className="flex flex-col space-y-2">
          {posts.map((post) => (
            <Link
              key={post.slug}
              className="group flex flex-col gap-1 rounded-xl border border-white/[0.08] bg-[#111318] px-5 py-4 transition-colors hover:border-white/[0.2] sm:flex-row sm:items-baseline sm:gap-4"
              href={`/blog/${post.slug}`}
            >
              <p className="w-[140px] shrink-0 font-mono text-xs tabular-nums text-[#F2B705]">
                {formatLocalizedDate(post.publishedAt, locale)}
              </p>
              <p className="text-sm tracking-tight text-[#D2D6DF] transition-colors group-hover:text-white sm:text-base">
                {post.title}
              </p>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
