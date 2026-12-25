'use client'

import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Copy, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PROJECTS, type ProjectItem } from 'app/data/projects'
import { localizeProject, UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

export function ProjectModal({
  projects = PROJECTS,
  project: rawProject,
  onClose,
  onSelectProject,
}: {
  projects?: ProjectItem[]
  project: ProjectItem | null
  onClose: () => void
  onSelectProject: (project: ProjectItem) => void
}) {
  const [copied, setCopied] = useState(false)
  const { locale } = useLanguage()
  const t = UI_COPY[locale].modal
  const categoryLabels = UI_COPY[locale].projects.categoryLabels

  useEffect(() => {
    if (!rawProject) return
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [rawProject, onClose])

  if (!rawProject) return null

  const project = localizeProject(rawProject, locale)
  const index = projects.findIndex((item) => item.id === rawProject.id)
  const previousRaw = projects[(index - 1 + projects.length) % projects.length]
  const nextRaw = projects[(index + 1) % projects.length]
  const previous = localizeProject(previousRaw, locale)
  const next = localizeProject(nextRaw, locale)

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/#${project.demoSlug}`
      )
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {}
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#08090B]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#111318] shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#A1A6B2]">
            <span>{categoryLabels[project.category]}</span>
            <span>·</span>
            <span className="font-mono">{project.year}</span>
            <span>·</span>
            <span>{project.role}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.1] text-[#E5E7EE] hover:border-white/[0.25]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto">
          <div className="relative h-56 w-full overflow-hidden border-b border-white/[0.08] bg-[#0B0D11] sm:h-72">
            <img
              src={project.image ?? '/images/portfolio/hero.jpg'}
              alt={project.imageAlt ?? project.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111318] via-transparent to-transparent" />
          </div>
          <div className="p-6 sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2
                  id="project-modal-title"
                  className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F6] sm:text-3xl"
                >
                  {project.title}
                </h2>
                <p className="mt-1.5 text-sm text-[#A1A6B2]">
                  {project.role}
                  <span className="mx-1.5">·</span>
                  <span className="font-mono text-xs">{project.repoLabel}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                {project.url && (
                  <a
                    href={project.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#08090B] transition-colors hover:bg-[#F7C948]"
                  >
                    {t.visitSite}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={copyLink}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/[0.12] bg-[#171A21] px-4 py-2 text-xs font-medium text-[#E5E7EE] hover:border-white/[0.25]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#F2B705]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#A1A6B2]" />
                  )}
                  {copied ? t.copiedLink : t.copyLink}
                </button>
              </div>
            </div>
            <dl className="mt-7 grid grid-cols-1 divide-y divide-white/[0.08] border-y border-white/[0.08] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {project.metrics.map((metric) => (
                <div key={metric.label} className="py-4 sm:px-5 first:sm:pl-0">
                  <dd className="font-mono text-xl text-[#F2B705]">
                    {metric.value}
                  </dd>
                  <dt className="mt-1 text-xs text-[#9298A6]">
                    {metric.label}
                  </dt>
                </div>
              ))}
            </dl>
            <div className="mt-8 grid gap-7 md:grid-cols-3">
              {(
                [
                  [t.problem, project.problem],
                  [t.architecture, project.architecture],
                  [t.outcome, project.outcome],
                ] as const
              ).map(([label, text]) => (
                <div key={label}>
                  <h3 className="font-display text-sm font-semibold text-[#F4F4F6]">
                    {label}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#A1A6B2]">
                    {text}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-8 border-t border-white/[0.08] pt-5 text-xs text-[#888E9C]">
              <span className="font-medium text-[#D2D6DF]">{t.techStack}</span>{' '}
              {project.stack.join(' · ')}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-white/[0.08] bg-[#0D0F14] px-6 py-3.5">
          <button
            type="button"
            onClick={() => onSelectProject(previousRaw)}
            className="inline-flex items-center gap-2 text-xs text-[#A1A6B2] hover:text-[#F4F4F6]"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">{previous.title}</span>
            <span className="sm:hidden">{t.previous}</span>
          </button>
          <span className="font-mono text-xs text-[#787E8C]">
            {String(index + 1).padStart(2, '0')} /{' '}
            {String(projects.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => onSelectProject(nextRaw)}
            className="inline-flex items-center gap-2 text-xs text-[#A1A6B2] hover:text-[#F4F4F6]"
          >
            <span className="hidden sm:inline">{next.title}</span>
            <span className="sm:hidden">{t.next}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
