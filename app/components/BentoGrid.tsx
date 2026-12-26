'use client'

import { ArrowUpRight, Play } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import {
  CATEGORIES,
  PROJECTS,
  type ProjectCategory,
  type ProjectItem,
} from 'app/data/projects'
import { localizeProject, UI_COPY } from 'app/lib/i18n'
import {
  getInteractiveDemoByProjectId,
  type InteractiveDemo,
} from 'app/lib/interactive'
import { useLanguage } from './language-provider'
import { DataStreamVisual, TopographyVisual } from './BentoVisuals'

export function BentoGrid({
  projects = PROJECTS,
  onSelectProject,
  onOpenDemo,
}: {
  projects?: ProjectItem[]
  onSelectProject: (project: ProjectItem) => void
  onOpenDemo?: (demo: InteractiveDemo) => void
}) {
  const { locale } = useLanguage()
  const t = UI_COPY[locale].projects
  const [activeCategory, setActiveCategory] = useState<ProjectCategory>('Tümü')

  const filtered =
    activeCategory === 'Tümü'
      ? projects
      : projects.filter((project) => project.category === activeCategory)

  const pointer = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty(
      '--mouse-x',
      `${event.clientX - rect.left}px`
    )
    event.currentTarget.style.setProperty(
      '--mouse-y',
      `${event.clientY - rect.top}px`
    )
  }

  return (
    <section id="projeler" className="py-12 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col gap-5 border-b border-white/[0.08] pb-7 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs font-medium text-[#F2B705]">
              {t.kicker} <span className="mx-1.5 text-[#565C6B]">·</span> 2024 –
              2026
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em] text-[#F4F4F6] sm:text-4xl">
              {t.title}
            </h1>
          </div>
          <div
            role="tablist"
            aria-label={t.categoriesLabel}
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#111318] p-1.5"
          >
            {CATEGORIES.map((category) => {
              const active = activeCategory === category
              const count =
                category === 'Tümü'
                  ? projects.length
                  : projects.filter((p) => p.category === category).length
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(category)}
                  className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${active ? 'bg-[#F2B705] font-semibold text-[#08090B]' : 'text-[#A1A6B2] hover:bg-white/[0.05] hover:text-[#F4F4F6]'}`}
                >
                  <span>{t.categoryLabels[category]}</span>
                  <span className="font-mono text-[11px] opacity-70">
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {filtered.map((rawProject) => {
            const project = localizeProject(rawProject, locale)
            const interactiveDemo = getInteractiveDemoByProjectId(project.id)
            return (
              <div
                key={project.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectProject(rawProject)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelectProject(rawProject)
                  }
                }}
                onMouseMove={pointer}
                aria-label={`${project.title} ${t.openProjectSuffix}`}
                className={`bento-spotlight group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border bg-[#111318] text-left transition-all hover:-translate-y-1 hover:border-white/[0.22] ${
                  project.featured
                    ? 'border-[#F2B705]/25'
                    : 'border-white/[0.08]'
                }`}
              >
                <div className="relative h-44 w-full shrink-0 overflow-hidden border-b border-white/[0.06] bg-[#0C0E13] sm:h-48">
                  {project.visualType === 'image' && project.image ? (
                    <>
                      <img
                        src={project.image}
                        alt={project.imageAlt ?? project.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111318] via-[#111318]/20 to-transparent" />
                    </>
                  ) : project.visualType === 'datastream' ? (
                    <DataStreamVisual />
                  ) : (
                    <TopographyVisual />
                  )}

                  {project.featured && (
                    <span className="absolute left-4 top-4 rounded-full border border-[#F2B705]/40 bg-[#08090B]/80 px-2.5 py-1 font-mono text-[11px] font-medium text-[#F8D878] backdrop-blur-sm">
                      {locale === 'en' ? 'Featured' : 'Öne Çıkan'}
                    </span>
                  )}
                  {!project.featured && interactiveDemo && (
                    <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-[#F2B705]/40 bg-[#08090B]/80 px-2.5 py-1 font-mono text-[11px] font-medium text-[#F8D878] backdrop-blur-sm">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#F2B705]" />
                      {locale === 'en' ? 'Interactive' : 'İnteraktif'}
                    </span>
                  )}
                </div>

                <div className="relative z-10 flex flex-1 flex-col p-6">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-xs text-[#A1A6B2]">
                      {t.categoryLabels[project.category]}
                      <span className="mx-2 text-[#565C6B]">·</span>
                      <span className="font-mono">{project.year}</span>
                    </p>
                    {project.url ? (
                      <a
                        href={project.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => event.stopPropagation()}
                        aria-label={`${project.title} — ${UI_COPY[locale].modal.visitSite}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#F2B705]/40 bg-[#F2B705]/10 text-[#F2B705] transition-colors hover:bg-[#F2B705] hover:text-[#08090B]"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    ) : (
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] text-[#F2B705]">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    )}
                  </div>

                  <h2 className="mt-4 font-display text-xl font-semibold tracking-tight text-[#F4F4F6]">
                    {project.title}
                  </h2>

                  <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-[#A1A6B2]">
                    {project.summary}
                  </p>

                  <div className="mt-auto pt-5">
                    <div className="flex flex-wrap items-end justify-between gap-3 border-t border-white/[0.08] pt-4">
                      <div className="min-w-0">
                        <p className="truncate text-xs text-[#888E9C]">
                          {project.stack.join(' / ')}
                        </p>
                        <p className="mt-1.5 font-mono text-xs font-medium text-[#F2B705]">
                          {project.highlightMetric}
                        </p>
                      </div>
                      {interactiveDemo && onOpenDemo && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation()
                            onOpenDemo(interactiveDemo)
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-3.5 py-2 text-xs font-semibold text-[#08090B] transition-colors hover:bg-[#F7C948]"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>{locale === 'en' ? 'Try Live' : 'Canlı Dene'}</span>
                        </button>
                      )}
                      {project.url && (
                        <a
                          href={project.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2B705] px-3.5 py-2 text-xs font-semibold text-[#08090B] transition-colors hover:bg-[#F7C948]"
                        >
                          <span>{project.repoLabel || project.title}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
