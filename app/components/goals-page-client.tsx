'use client'

import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Star,
  Target,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { BookItem, GoalItem, GoalStatus } from 'app/lib/content'
import { formatLocalizedDate, UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

type StatusFilter = 'all' | GoalStatus

const STATUS_ORDER: StatusFilter[] = [
  'all',
  'in_progress',
  'planned',
  'completed',
]

const ARTICLE_GOAL_ID = '36-makale-yazmak'
const ARTICLE_GOAL_TARGET = 36

const BOOK_GOAL_ID = '36-kitap-okumak'
const BOOK_GOAL_TARGET = 36

export function GoalsPageClient({
  goals,
  articleCount = 0,
  books = [],
}: {
  goals: GoalItem[]
  articleCount?: number
  books?: BookItem[]
}) {
  const { locale } = useLanguage()
  const t = UI_COPY[locale].goals
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [booksModalOpen, setBooksModalOpen] = useState(false)

  useEffect(() => {
    if (!booksModalOpen) return
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setBooksModalOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [booksModalOpen])

  const totalCount = goals.length
  const completedCount = goals.filter((g) => g.status === 'completed').length
  const progressPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  const filtered =
    filter === 'all' ? goals : goals.filter((g) => g.status === filter)

  const bookCount = books.length
  const bookPercent = Math.min(
    100,
    Math.round((bookCount / BOOK_GOAL_TARGET) * 100)
  )
  const remainingBooks = Math.max(0, BOOK_GOAL_TARGET - bookCount)

  const getStatusBadge = (status: GoalStatus) => {
    if (status === 'completed') {
      return {
        icon: <CheckCircle2 className="h-3.5 w-3.5" />,
        className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
        label: t.statusLabels.completed,
      }
    }
    if (status === 'in_progress') {
      return {
        icon: <Clock className="h-3.5 w-3.5" />,
        className: 'border-[#F2B705]/35 bg-[#F2B705]/10 text-[#F8D878]',
        label: t.statusLabels.in_progress,
      }
    }
    return {
      icon: <Circle className="h-3.5 w-3.5" />,
      className: 'border-white/[0.12] bg-white/[0.04] text-[#A1A6B2]',
      label: t.statusLabels.planned,
    }
  }

  return (
    <>
      <section className="mx-auto max-w-[1040px] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="border-b border-white/[0.08] pb-8">
          <p className="font-mono text-xs font-medium text-[#F2B705]">
            {t.kicker}
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[#F4F4F6] sm:text-5xl">
            {t.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#A1A6B2]">
            {t.description}
          </p>

          <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#111318] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm font-medium text-[#F4F4F6]">
                <Target className="h-4 w-4 text-[#F2B705]" />
                <span>{t.progressLabel}</span>
              </div>
              <p className="font-mono text-xs text-[#A1A6B2]">
                <span className="text-[#F2B705]">{completedCount}</span> /{' '}
                {totalCount} {t.completedOf} ({progressPercent}%)
              </p>
            </div>
            <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#E0AD27] via-[#F2C13D] to-[#F8D878] transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label={t.title}
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#111318] p-1.5"
          >
            {STATUS_ORDER.map((statusKey) => {
              const active = filter === statusKey
              const count =
                statusKey === 'all'
                  ? goals.length
                  : goals.filter((g) => g.status === statusKey).length
              const label =
                statusKey === 'all' ? t.allFilter : t.statusLabels[statusKey]

              return (
                <button
                  key={statusKey}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(statusKey)}
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#F2B705] font-semibold text-[#08090B]'
                      : 'text-[#A1A6B2] hover:bg-white/[0.05] hover:text-[#F4F4F6]'
                  }`}
                >
                  <span>{label}</span>
                  <span className="font-mono text-[11px] opacity-75">
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#111318] p-8 text-center text-sm text-[#A1A6B2]">
            {t.empty}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
            {filtered.map((goal, idx) => {
              const title =
                locale === 'en' ? goal.titleEn || goal.title : goal.title
              const summary =
                locale === 'en' ? goal.summaryEn || goal.summary : goal.summary
              const targetMetric =
                locale === 'en'
                  ? goal.targetMetricEn || goal.targetMetric
                  : goal.targetMetric
              const categoryLabel =
                t.categoryLabels[goal.category] || goal.category
              const badge = getStatusBadge(goal.status)

              const isArticleGoal = goal.id === ARTICLE_GOAL_ID
              const isBookGoal = goal.id === BOOK_GOAL_ID

              const articlePercent = Math.min(
                100,
                Math.round((articleCount / ARTICLE_GOAL_TARGET) * 100)
              )
              const remainingArticles = Math.max(
                0,
                ARTICLE_GOAL_TARGET - articleCount
              )

              const isInternalUrl = goal.url?.startsWith('/')

              return (
                <article
                  key={goal.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111318] p-6 transition-colors hover:border-white/[0.18]"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono text-xs text-[#888E9C]">
                        {String(idx + 1).padStart(2, '0')} · {categoryLabel} ·{' '}
                        {goal.year}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${badge.className}`}
                      >
                        {badge.icon}
                        {badge.label}
                      </span>
                    </div>

                    <h2 className="mt-4 font-display text-xl font-semibold leading-snug tracking-tight text-[#F4F4F6]">
                      {title}
                    </h2>

                    {summary && (
                      <p className="mt-3 text-sm leading-relaxed text-[#A1A6B2]">
                        {summary}
                      </p>
                    )}

                    {isArticleGoal && (
                      <div className="mt-5 rounded-xl border border-white/[0.06] bg-[#0B0D12] p-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-xs text-[#F4F4F6]">
                            <span className="text-sm font-semibold text-[#F2B705]">
                              {articleCount}
                            </span>{' '}
                            / {ARTICLE_GOAL_TARGET}{' '}
                            {locale === 'en' ? 'articles' : 'makale'}
                          </span>
                          <span className="font-mono text-xs text-[#9298A6]">
                            %{articlePercent}
                          </span>
                        </div>
                        <div className="relative mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#E0AD27] via-[#F2C13D] to-[#F8D878] transition-all duration-500"
                            style={{
                              width: `${articleCount > 0 ? Math.max(4, articlePercent) : 0}%`,
                            }}
                          />
                        </div>
                        <p className="mt-2 text-[11px] text-[#888E9C]">
                          {remainingArticles === 0
                            ? locale === 'en'
                              ? 'Target reached!'
                              : 'Hedefe ulaşıldı!'
                            : locale === 'en'
                              ? `${remainingArticles} articles left to reach the goal`
                              : `Hedefe ${remainingArticles} makale kaldı`}
                        </p>
                      </div>
                    )}

                    {isBookGoal && (
                      <div className="mt-5 rounded-xl border border-white/[0.06] bg-[#0B0D12] p-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-xs text-[#F4F4F6]">
                            <span className="text-sm font-semibold text-[#F2B705]">
                              {bookCount}
                            </span>{' '}
                            / {BOOK_GOAL_TARGET}{' '}
                            {locale === 'en' ? 'books' : 'kitap'}
                          </span>
                          <span className="font-mono text-xs text-[#9298A6]">
                            %{bookPercent}
                          </span>
                        </div>
                        <div className="relative mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#E0AD27] via-[#F2C13D] to-[#F8D878] transition-all duration-500"
                            style={{
                              width: `${bookCount > 0 ? Math.max(4, bookPercent) : 0}%`,
                            }}
                          />
                        </div>
                        <p className="mt-2 text-[11px] text-[#888E9C]">
                          {remainingBooks === 0
                            ? locale === 'en'
                              ? 'Target reached!'
                              : 'Hedefe ulaşıldı!'
                            : locale === 'en'
                              ? `${remainingBooks} books left to reach the goal`
                              : `Hedefe ${remainingBooks} kitap kaldı`}
                        </p>

                        {books.length > 0 && (
                          <div className="mt-3.5 flex items-center gap-2 overflow-hidden pt-2 border-t border-white/[0.06]">
                            {books.slice(0, 5).map((book) => (
                              <button
                                key={book.id}
                                type="button"
                                onClick={() => setBooksModalOpen(true)}
                                title={`${book.title} — ${book.author}`}
                                className="h-14 w-10 shrink-0 overflow-hidden rounded-md border border-white/[0.1] bg-[#161922] transition-transform hover:-translate-y-0.5"
                              >
                                {book.cover ? (
                                  <img
                                    src={book.cover}
                                    alt={book.title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span className="flex h-full w-full items-center justify-center text-[#F2B705]">
                                    <BookOpen className="h-4 w-4" />
                                  </span>
                                )}
                              </button>
                            ))}
                            {books.length > 5 && (
                              <button
                                type="button"
                                onClick={() => setBooksModalOpen(true)}
                                className="flex h-14 w-10 shrink-0 items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.04] font-mono text-xs text-[#A1A6B2] hover:text-[#F4F4F6]"
                              >
                                +{books.length - 5}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {(targetMetric || goal.url || isBookGoal) && (
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                      {targetMetric ? (
                        <span className="font-mono text-xs font-medium text-[#F2B705]">
                          {targetMetric}
                        </span>
                      ) : (
                        <span />
                      )}

                      {isBookGoal ? (
                        <button
                          type="button"
                          onClick={() => setBooksModalOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-3.5 py-1.5 text-xs font-semibold text-[#08090B] transition-colors hover:bg-[#F7C948]"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>
                            {locale === 'en'
                              ? `Books Read (${bookCount})`
                              : `Okuduğum Kitaplar (${bookCount})`}
                          </span>
                        </button>
                      ) : goal.url ? (
                        isInternalUrl ? (
                          <Link
                            href={goal.url}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-3.5 py-1.5 text-xs font-semibold text-[#08090B] transition-colors hover:bg-[#F7C948]"
                          >
                            <span>
                              {locale === 'en'
                                ? 'View Articles'
                                : 'Yazılara Git'}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <a
                            href={goal.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-3.5 py-1.5 text-xs font-semibold text-[#08090B] transition-colors hover:bg-[#F7C948]"
                          >
                            <span>
                              {goal.url
                                .replace(/^https?:\/\//, '')
                                .replace(/\/$/, '')}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        )
                      ) : null}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Bookshelf Modal */}
      {booksModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#08090B]/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="books-modal-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setBooksModalOpen(false)
          }}
        >
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#111318] shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
              <div>
                <h2
                  id="books-modal-title"
                  className="font-display text-lg font-semibold text-[#F4F4F6]"
                >
                  {locale === 'en' ? 'Books Read (2027)' : 'Okuduğum Kitaplar (2027)'}
                </h2>
                <p className="mt-0.5 font-mono text-xs text-[#9298A6]">
                  <span className="text-[#F2B705]">{bookCount}</span> /{' '}
                  {BOOK_GOAL_TARGET}{' '}
                  {locale === 'en' ? 'books completed' : 'kitap tamamlandı'} (%{bookPercent})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBooksModalOpen(false)}
                aria-label={locale === 'en' ? 'Close' : 'Kapat'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.1] text-[#E5E7EE] hover:border-white/[0.25]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-6">
              {books.length === 0 ? (
                <div className="rounded-xl border border-white/[0.08] bg-[#0B0D12] p-10 text-center">
                  <BookOpen className="mx-auto h-8 w-8 text-[#F2B705]/70" />
                  <p className="mt-4 text-sm font-medium text-[#F4F4F6]">
                    {locale === 'en'
                      ? 'No books added yet.'
                      : 'Henüz okunan kitap eklenmedi.'}
                  </p>
                  <p className="mt-1.5 text-xs text-[#888E9C]">
                    {locale === 'en'
                      ? 'Finished books will appear here with their covers as they are added.'
                      : 'Okuduğun kitapları Keystatic panelinden ekledikçe kapak fotoğraflarıyla burada listelenecek.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {books.map((book) => (
                    <div
                      key={book.id}
                      className="flex gap-4 rounded-xl border border-white/[0.08] bg-[#0B0D12] p-4"
                    >
                      <div className="h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-white/[0.08] bg-[#161922]">
                        {book.cover ? (
                          <img
                            src={book.cover}
                            alt={book.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#F2B705]/70">
                            <BookOpen className="h-6 w-6" />
                          </div>
                        )}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <h3 className="font-display text-base font-semibold leading-snug text-[#F4F4F6]">
                          {book.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#A1A6B2]">
                          {book.author}
                        </p>
                        {(book.finishedAt || book.rating) && (
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[#888E9C]">
                            {book.finishedAt && (
                              <span className="font-mono">
                                {formatLocalizedDate(book.finishedAt, locale)}
                              </span>
                            )}
                            {book.rating && (
                              <span className="inline-flex items-center gap-0.5 font-mono text-[#F2B705]">
                                <Star className="h-3 w-3 fill-[#F2B705]" />
                                {book.rating}/5
                              </span>
                            )}
                          </div>
                        )}
                        {book.note && (
                          <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#A1A6B2]">
                            {book.note}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
