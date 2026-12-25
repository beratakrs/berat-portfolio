'use client'

import { ArrowUpRight } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import {
  CATEGORIES,
  PROJECTS,
  type ProjectCategory,
  type ProjectItem,
} from 'app/data/projects'
import { localizeProject, UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'
import { DataStreamVisual, TopographyVisual } from './BentoVisuals'

export function BentoGrid({
  projects = PROJECTS,
  onSelectProject,
}: {
  projects?: ProjectItem[]
  onSelectProject: (project: ProjectItem) => void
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
    <section id="projeler" className="py-20 sm:py-24 lg:py-28">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
        <div className="flex flex-col gap-6 border-b border-white/[0.08] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium text-[#A1A6B2]">
              {t.kicker} <span className="mx-1.5 text-[#565C6B]">·</span> 2024 –
              2026
            </p>
            <h2 className="mt-2.5 font-display text-3xl font-semibold tracking-[-0.025em] text-[#F4F4F6] sm:text-4xl">
              {t.title}
            </h2>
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
                  className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${active ? 'bg-[#F2B705] font-semibold text-[#08090B]' : 'text-[#A1A6B2] hover:bg-white/[0.05] hover:text-[#F4F4F6]'}`}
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
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-6 lg:grid-cols-12">
          {filtered.map((rawProject) => {
            const project = localizeProject(rawProject, locale)
            const featured = activeCategory === 'Tümü' && project.featured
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
                className={`bento-spotlight group relative flex min-h-[310px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111318] text-left transition-all hover:-translate-y-1 hover:border-white/[0.2] ${featured ? 'min-h-[440px] lg:min-h-[540px]' : ''} ${activeCategory === 'Tümü' ? project.bentoSpan : 'md:col-span-3 lg:col-span-6'}`}
              >
                {project.visualType === 'image' && project.image ? (
                  <div
                    className={`${featured ? 'absolute inset-0' : 'relative h-48 sm:h-52'} overflow-hidden bg-[#0C0E13]`}
                  >
                    <img
                      src={project.image}
                      alt={project.imageAlt ?? project.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div
                      className={`absolute inset-0 ${featured ? 'bg-gradient-to-t from-[#08090B] via-[#08090B]/70 to-[#08090B]/10' : 'bg-gradient-to-t from-[#111318] via-[#111318]/20 to-transparent'}`}
                    />
                  </div>
                ) : project.visualType === 'datastream' ? (
                  <div className="relative h-44 w-full overflow-hidden border-b border-white/[0.06] sm:h-48">
                    <DataStreamVisual />
                  </div>
                ) : (
                  <div className="relative h-44 w-full overflow-hidden border-b border-white/[0.06] sm:h-48">
                    <TopographyVisual />
                  </div>
                )}
                <div
                  className={`relative z-10 flex flex-1 flex-col justify-end ${featured ? 'mt-auto p-6 pt-36 sm:p-8 sm:pt-44' : 'p-6'}`}
                >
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
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#F2B705]/40 bg-[#F2B705]/10 text-[#F2B705] transition-colors hover:bg-[#F2B705] hover:text-[#08090B]"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    ) : (
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.1] text-[#F2B705]">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                  <h3 className="mt-5 font-display text-xl font-semibold tracking-tight text-[#F4F4F6] sm:text-2xl">
                    {project.title}
                  </h3>
                  <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[#A1A6B2] sm:text-base">
                    {project.summary}
                  </p>
                  <div className="mt-6 flex flex-wrap items-end justify-between gap-3 border-t border-white/[0.1] pt-4">
                    <div className="min-w-0">
                      <p className="truncate text-xs text-[#888E9C]">
                        {project.stack.join(' / ')}
                      </p>
                      <p className="mt-2 font-mono text-xs font-medium text-[#F2B705]">
                        {project.highlightMetric}
                      </p>
                    </div>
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
            )
          })}
        </div>
      </div>
    </section>
  )
}
