'use client'

import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  X,
} from 'lucide-react'
import { useEffect } from 'react'
import { PROJECTS, type ProjectItem } from 'app/data/projects'
import { localizeProject, UI_COPY } from 'app/lib/i18n'
import {
  getInteractiveDemoByProjectId,
  type InteractiveDemo,
} from 'app/lib/interactive'
import { DataStreamVisual, TopographyVisual } from './BentoVisuals'
import { useLanguage } from './language-provider'

export function ProjectModal({
  projects = PROJECTS,
  project: rawProject,
  onClose,
  onSelectProject,
  onOpenDemo,
}: {
  projects?: ProjectItem[]
  project: ProjectItem | null
  onClose: () => void
  onSelectProject: (project: ProjectItem) => void
  onOpenDemo?: (demo: InteractiveDemo) => void
}) {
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
  const demo = getInteractiveDemoByProjectId(project.id)

  const notes = [
    { label: t.problem, text: project.problem },
    { label: t.architecture, text: project.architecture },
    { label: t.outcome, text: project.outcome },
  ].filter((entry) => Boolean(entry.text))

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-[760px] flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0f1013] shadow-[0_36px_110px_-24px_rgba(0,0,0,0.95)]">
        {/* Minimal top bar */}
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.07] px-6 py-4 sm:px-8">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#8E94A0]">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#e0ad27]">
              {categoryLabels[project.category]}
            </span>
            <span className="text-white/20">·</span>
            <span className="font-mono text-[11.5px]">{project.year}</span>
            {project.role && (
              <>
                <span className="text-white/20">·</span>
                <span>{project.role}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.1] text-[#A1A6B2] transition-colors hover:border-white/[0.25] hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Editorial scrollable body */}
        <div className="editorial-scroll flex-1 overflow-y-auto px-6 py-6 sm:px-8 sm:py-7">
          {/* Compact side-by-side editorial header so all details fit without scrolling */}
          <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-[230px_1fr] sm:gap-6">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-black/40 ring-1 ring-inset ring-white/[0.08]">
              {project.visualType === 'image' && project.image ? (
                <img
                  src={project.image}
                  alt={project.imageAlt ?? project.title}
                  className="h-full w-full object-cover"
                />
              ) : project.visualType === 'datastream' ? (
                <DataStreamVisual />
              ) : (
                <TopographyVisual />
              )}
            </div>

            <div className="min-w-0">
              <h2
                id="project-modal-title"
                className="font-editorial text-2xl font-bold leading-tight tracking-[-0.02em] text-[#F4F2EE] sm:text-[1.75rem]"
              >
                {project.title}
              </h2>
              <p className="mt-2.5 font-reading text-[14.5px] leading-[1.68] text-[#DCD9D2] sm:text-[15px]">
                {project.summary}
              </p>

              {(demo || project.url) && (
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {demo && onOpenDemo && (
                    <button
                      type="button"
                      onClick={() => onOpenDemo(demo)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#e0ad27] px-3.5 py-2 text-xs font-semibold text-[#0d0c0a] transition-colors hover:bg-[#f2c13d]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>{locale === 'en' ? 'Try Live' : 'Canlı Dene'}</span>
                    </button>
                  )}
                  {demo && (
                    <a
                      href={`/interaktif/${demo.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-2 text-xs font-medium text-[#D2D6DF] transition-colors hover:border-[#e0ad27]/60 hover:text-[#F2C13D]"
                    >
                      <span>
                        {locale === 'en' ? 'Open in new tab' : 'Yeni sekmede aç'}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {project.url && (
                    <a
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#e0ad27] px-3.5 py-2 text-xs font-semibold text-[#0d0c0a] transition-colors hover:bg-[#f2c13d]"
                    >
                      <span>{t.visitSite}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Quiet key highlights strip */}
          {project.metrics.length > 0 && (
            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 border-y border-white/[0.08] py-4">
              {project.metrics.map((metric) => (
                <div key={metric.label} className="min-w-[140px]">
                  <dd className="font-mono text-sm font-medium text-[#e0ad27]">
                    {metric.value}
                  </dd>
                  <dt className="mt-0.5 text-xs text-[#8E94A0]">
                    {metric.label}
                  </dt>
                </div>
              ))}
            </dl>
          )}

          {/* Editorial left-label / right-prose notes */}
          <div className="mt-5 space-y-4">
            {notes.map((item) => (
              <div
                key={item.label}
                className="grid gap-1.5 border-b border-white/[0.06] pb-4 last:border-b-0 last:pb-0 sm:grid-cols-[135px_1fr] sm:gap-6"
              >
                <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8E94A0] sm:pt-1">
                  {item.label}
                </h3>
                <p className="text-[14px] leading-[1.7] text-[#C8CCD6]">
                  {item.text}
                </p>
              </div>
            ))}
          </div>

          {/* Minimal tech stack line */}
          <div className="mt-5 border-t border-white/[0.08] pt-4 font-mono text-[11.5px] text-[#7E8492]">
            <span className="text-[#A1A6B2]">{t.techStack}</span>{' '}
            {project.stack.join(' · ')}
          </div>
        </div>

        {/* Slim prev / next footer */}
        <footer className="flex shrink-0 items-center justify-between gap-4 border-t border-white/[0.07] bg-[#0c0d10] px-6 py-3.5 sm:px-8">
          <button
            type="button"
            onClick={() => onSelectProject(previousRaw)}
            className="inline-flex max-w-[40%] items-center gap-1.5 text-xs text-[#8E94A0] transition-colors hover:text-[#F4F2EE]"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
            <span className="hidden truncate sm:inline">{previous.title}</span>
            <span className="sm:hidden">{t.previous}</span>
          </button>
          <span className="font-mono text-[11px] text-[#666C7A]">
            {String(index + 1).padStart(2, '0')} /{' '}
            {String(projects.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => onSelectProject(nextRaw)}
            className="inline-flex max-w-[40%] items-center gap-1.5 text-xs text-[#8E94A0] transition-colors hover:text-[#F4F2EE]"
          >
            <span className="hidden truncate sm:inline">{next.title}</span>
            <span className="sm:hidden">{t.next}</span>
            <ChevronRight className="h-4 w-4 shrink-0" />
          </button>
        </footer>
      </div>
    </div>
  )
}
