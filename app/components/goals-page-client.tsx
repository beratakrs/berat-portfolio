'use client'

import { BookOpen, Star, X } from 'lucide-react'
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

  return (
    <>
      <div className="goals-page">
        <header>
          <p className="goals-kicker">{t.kicker}</p>
          <h1 className="goals-title">{t.title}</h1>
          <p className="goals-lede">{t.description}</p>
        </header>

        <section className="goals-summary" aria-label={t.progressLabel}>
          <div className="goals-summary__row">
            <span className="goals-summary__label">{t.progressLabel}</span>
            <span className="goals-summary__value">
              <b>{completedCount}</b> / {totalCount} {t.completedOf}{' '}
              <span className="dim">· %{progressPercent}</span>
            </span>
          </div>
          <div
            className="goals-meter"
            role="progressbar"
            aria-label={t.progressLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
          >
            <span
              style={{
                width: `${completedCount > 0 ? Math.max(2, progressPercent) : 0}%`,
              }}
            />
          </div>
        </section>

        <nav className="goals-filters" aria-label={t.title}>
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
                aria-pressed={active}
                onClick={() => setFilter(statusKey)}
                className={`goals-filter ${active ? 'is-active' : ''}`}
              >
                {label}
                <span className="count">{count}</span>
              </button>
            )
          })}
        </nav>

        {filtered.length === 0 ? (
          <p className="goals-empty">{t.empty}</p>
        ) : (
          <section className="goals-grid" aria-label={t.title}>
            {filtered.map((goal) => {
              const title =
                locale === 'en' ? goal.titleEn || goal.title : goal.title
              const categoryLabel =
                t.categoryLabels[goal.category] || goal.category
              const stateLabel = t.statusLabels[goal.status]
              const stateClass =
                goal.status === 'completed'
                  ? 'goal-card__state goal-card__state--done'
                  : goal.status === 'planned'
                    ? 'goal-card__state goal-card__state--planned'
                    : 'goal-card__state'

              const isArticleGoal = goal.id === ARTICLE_GOAL_ID
              const isBookGoal = goal.id === BOOK_GOAL_ID

              const articlePercent = Math.min(
                100,
                Number(((articleCount / ARTICLE_GOAL_TARGET) * 100).toFixed(1))
              )

              const cardInner = (
                <>
                  <span className="goal-card__thumb">
                    {goal.image ? (
                      <img src={goal.image} alt={title} />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center font-mono text-[11px] uppercase tracking-[0.18em] text-[#71747c]">
                        {locale === 'en' ? 'image' : 'görsel'}
                      </span>
                    )}
                  </span>

                  <h2 className="goal-card__title">{title}</h2>

                  <span className="goal-card__meta">
                    <span>{categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className={stateClass}>{stateLabel}</span>
                  </span>

                  {isArticleGoal && (
                    <span className="goal-card__progress">
                      <span
                        className="goals-meter"
                        role="progressbar"
                        aria-label={
                          locale === 'en'
                            ? 'Article progress'
                            : 'Makale ilerlemesi'
                        }
                        aria-valuemin={0}
                        aria-valuemax={ARTICLE_GOAL_TARGET}
                        aria-valuenow={articleCount}
                      >
                        <span
                          style={{
                            width: `${articleCount > 0 ? Math.max(2.8, articlePercent) : 0}%`,
                          }}
                        />
                      </span>
                      <span className="goal-card__note">
                        <span>
                          {articleCount} / {ARTICLE_GOAL_TARGET}{' '}
                          {locale === 'en' ? 'articles' : 'makale'}
                        </span>
                        <span>%{Math.round(articlePercent)}</span>
                      </span>
                    </span>
                  )}

                  {isBookGoal && (
                    <span className="goal-card__progress">
                      <span
                        className="goals-meter"
                        role="progressbar"
                        aria-label={
                          locale === 'en'
                            ? 'Reading progress'
                            : 'Kitap ilerlemesi'
                        }
                        aria-valuemin={0}
                        aria-valuemax={BOOK_GOAL_TARGET}
                        aria-valuenow={bookCount}
                      >
                        <span
                          style={{
                            width: `${bookCount > 0 ? Math.max(2.8, bookPercent) : 0}%`,
                          }}
                        />
                      </span>
                      <span className="goal-card__note">
                        <span>
                          {bookCount} / {BOOK_GOAL_TARGET}{' '}
                          {locale === 'en' ? 'books' : 'kitap'}
                        </span>
                        <span className="goal-card__note-action">
                          {locale === 'en' ? 'Bookshelf ↗' : 'Kitaplık ↗'}
                        </span>
                      </span>
                    </span>
                  )}
                </>
              )

              if (isBookGoal) {
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => setBooksModalOpen(true)}
                    className="goal-card"
                  >
                    {cardInner}
                  </button>
                )
              }

              if (goal.url?.startsWith('/')) {
                return (
                  <Link key={goal.id} href={goal.url} className="goal-card">
                    {cardInner}
                  </Link>
                )
              }

              if (goal.url) {
                return (
                  <a
                    key={goal.id}
                    href={goal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="goal-card"
                  >
                    {cardInner}
                  </a>
                )
              }

              return (
                <div key={goal.id} className="goal-card cursor-default">
                  {cardInner}
                </div>
              )
            })}
          </section>
        )}
      </div>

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
                  {locale === 'en'
                    ? 'Books Read (2027)'
                    : 'Okuduğum Kitaplar (2027)'}
                </h2>
                <p className="mt-0.5 font-mono text-xs text-[#9298A6]">
                  <span className="text-[#F2B705]">{bookCount}</span> /{' '}
                  {BOOK_GOAL_TARGET}{' '}
                  {locale === 'en' ? 'books completed' : 'kitap tamamlandı'} (%
                  {bookPercent})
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
