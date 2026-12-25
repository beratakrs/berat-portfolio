'use client'

import {
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Clock,
  Target,
} from 'lucide-react'
import { useState } from 'react'
import type { GoalItem, GoalStatus } from 'app/lib/content'
import { UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

type StatusFilter = 'all' | GoalStatus

const STATUS_ORDER: StatusFilter[] = [
  'all',
  'in_progress',
  'planned',
  'completed',
]

export function GoalsPageClient({ goals }: { goals: GoalItem[] }) {
  const { locale } = useLanguage()
  const t = UI_COPY[locale].goals
  const [filter, setFilter] = useState<StatusFilter>('all')

  const totalCount = goals.length
  const completedCount = goals.filter((g) => g.status === 'completed').length
  const progressPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  const filtered =
    filter === 'all' ? goals : goals.filter((g) => g.status === filter)

  const getStatusBadge = (status: GoalStatus) => {
    if (status === 'completed') {
      return {
        icon: <CheckCircle2 className="h-3.5 w-3.5" />,
        className:
          'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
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
                </div>

                {(targetMetric || goal.url) && (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
                    {targetMetric ? (
                      <span className="font-mono text-xs font-medium text-[#F2B705]">
                        {targetMetric}
                      </span>
                    ) : (
                      <span />
                    )}
                    {goal.url && (
                      <a
                        href={goal.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-3.5 py-1.5 text-xs font-semibold text-[#08090B] transition-colors hover:bg-[#F7C948]"
                      >
                        <span>
                          {goal.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
