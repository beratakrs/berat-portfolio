'use client'

import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import type { ArticleCategory } from 'app/blog/utils'
import { formatLocalizedDate, UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

const ARTICLE_ROOM_MAP: Record<ArticleCategory, string> = {
  Düşünceler: 'article-dusunceler',
  Teknoloji: 'article-teknoloji',
  Mühendislik: 'article-muhendislik',
  İnceleme: 'article-inceleme',
}

export interface ArticleNeighbor {
  slug: string
  title: string
  summary?: string
  category?: ArticleCategory
  image?: string
  readingMinutes?: number
}

export interface ArticleLayoutProps {
  title: string
  summary: string
  publishedAt: string
  category: ArticleCategory
  image?: string
  wordCount: number
  readingMinutes: number
  prev?: ArticleNeighbor | null
  next?: ArticleNeighbor | null
  children: ReactNode
}

export function ArticleLayout({
  title,
  summary,
  publishedAt,
  category,
  image,
  wordCount,
  readingMinutes,
  prev,
  next,
  children,
}: ArticleLayoutProps) {
  const { locale } = useLanguage()
  const t = UI_COPY[locale].blog
  const categoryLabel = t.categoryLabels[category] || category
  const [readProgress, setReadProgress] = useState(0)

  useEffect(() => {
    const room = ARTICLE_ROOM_MAP[category] || 'article-dusunceler'
    document.documentElement.dataset.room = room
    return () => {
      if (document.documentElement.dataset.room === room) {
        document.documentElement.dataset.room = 'blog'
      }
    }
  }, [category])

  useEffect(() => {
    let rafId = 0
    const updateProgress = () => {
      const doc = document.documentElement
      const scrollable = doc.scrollHeight - window.innerHeight
      if (scrollable <= 0) {
        setReadProgress(0)
        return
      }
      const next = Math.min(1, Math.max(0, window.scrollY / scrollable))
      setReadProgress(next)
    }
    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(updateProgress)
    }
    updateProgress()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const recommended = next || prev

  return (
    <>
      <div
        className="reading-progress"
        role="progressbar"
        aria-label={t.readingProgressLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(readProgress * 100)}
      >
        <span
          className="reading-progress__bar"
          style={{ transform: `scaleX(${readProgress})` }}
        />
      </div>

      <article className="mx-auto max-w-[1140px] px-5 pb-24 pt-8 sm:px-8 sm:pt-10 lg:px-10">
      {/* Top breadcrumb + prev/next strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] pb-4 text-xs text-[#9298A6]">
        <div className="flex items-center gap-2">
          <Link
            href="/blog"
            className="transition-colors hover:text-[#F4F2EE]"
          >
            {t.title}
          </Link>
          <span className="text-[#565C6B]">›</span>
          <span className="text-[#D2D6DF]">{categoryLabel}</span>
        </div>

        {(prev || next) && (
          <div className="hidden items-center gap-3 sm:flex">
            {prev && (
              <Link
                href={`/blog/${prev.slug}`}
                className="inline-flex max-w-[200px] items-center gap-1 truncate transition-colors hover:text-[#F4F2EE]"
              >
                <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{prev.title}</span>
              </Link>
            )}
            {prev && next && <span className="text-[#3C414E]">|</span>}
            {next && (
              <Link
                href={`/blog/${next.slug}`}
                className="inline-flex max-w-[200px] items-center gap-1 truncate transition-colors hover:text-[#F4F2EE]"
              >
                <span className="truncate">{next.title}</span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Editorial Hero */}
      {image ? (
        <header className="mt-8 grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111318] shadow-[0_28px_70px_-28px_rgba(0,0,0,0.9)]">
              <img
                src={image}
                alt={title}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090B]/40 via-transparent to-transparent" />
            </div>
          </div>
          <div className="lg:col-span-5">
            <h1 className="title font-editorial text-3xl font-bold leading-[1.08] tracking-[-0.02em] text-[#F4F2EE] sm:text-4xl lg:text-[2.75rem]">
              {title}
            </h1>
            <p className="mt-5 font-mono text-xs text-[#9C9A94]">
              <span>{formatLocalizedDate(publishedAt, locale)}</span>
              <span className="mx-2 text-[#565C6B]">·</span>
              <span>
                {wordCount.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR')}{' '}
                {t.wordsUnit}
              </span>
              <span className="mx-2 text-[#565C6B]">·</span>
              <span className="text-[#F2B705]">
                {readingMinutes} {t.minReadUnit}
              </span>
            </p>
          </div>
        </header>
      ) : (
        <header className="mx-auto mt-10 max-w-[720px]">
          <h1 className="title font-editorial text-4xl font-bold leading-[1.08] tracking-[-0.02em] text-[#F4F2EE] sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 font-mono text-xs text-[#9C9A94]">
            <span>{formatLocalizedDate(publishedAt, locale)}</span>
            <span className="mx-2 text-[#565C6B]">·</span>
            <span>
              {wordCount.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR')}{' '}
              {t.wordsUnit}
            </span>
            <span className="mx-2 text-[#565C6B]">·</span>
            <span className="text-[#F2B705]">
              {readingMinutes} {t.minReadUnit}
            </span>
          </p>
        </header>
      )}

      {/* Lead summary + Editorial body */}
      <div className="mx-auto mt-12 max-w-[680px] sm:mt-16">
        {summary && (
          <p className="font-reading text-lg leading-[1.75] text-[#ECE9E2] sm:text-[21px]">
            {summary}
          </p>
        )}

        <div className="article-prose mt-10">{children}</div>

        {/* Continue Reading / Next Article */}
        {recommended && (
          <section
            aria-label={t.continueReading}
            className="mt-16 border-t border-white/[0.08] pt-10"
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#e0ad27]">
              {next ? t.nextArticle : t.prevArticle}
            </p>
            <Link
              href={`/blog/${recommended.slug}`}
              className="group mt-4 flex flex-col gap-5 sm:flex-row sm:items-center"
            >
              {recommended.image && (
                <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl border border-white/[0.08] bg-black/30 sm:w-48">
                  <img
                    src={recommended.image}
                    alt={recommended.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="font-editorial text-2xl font-bold leading-snug text-[#F4F2EE] transition-colors group-hover:text-[#F2C13D]">
                  {recommended.title}
                </h2>
                {recommended.summary && (
                  <p className="mt-2 line-clamp-2 font-reading text-sm leading-relaxed text-[#B8B5AE]">
                    {recommended.summary}
                  </p>
                )}
                <div className="mt-3 inline-flex items-center gap-2 font-mono text-xs text-[#9C9A94]">
                  {recommended.category && (
                    <span>
                      {t.categoryLabels[recommended.category] ||
                        recommended.category}
                    </span>
                  )}
                  {recommended.readingMinutes && (
                    <>
                      <span className="text-[#565C6B]">·</span>
                      <span>
                        {recommended.readingMinutes} {t.minReadUnit}
                      </span>
                    </>
                  )}
                  <ArrowRight className="ml-1 h-3.5 w-3.5 text-[#e0ad27] transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </Link>
          </section>
        )}

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-8">
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#A1A6B2] transition-colors hover:text-[#F2B705]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.backToBlog}</span>
          </Link>
        </div>
      </div>
    </article>
    </>
  )
}
