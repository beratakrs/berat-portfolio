'use client'

import { ArrowRight, ArrowUpRight, Play } from 'lucide-react'
import { useState } from 'react'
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

  return (
    <section id="projeler" className="py-12 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-[1140px] px-5 sm:px-8 lg:px-10">
        {/* Editorial header */}
        <header className="max-w-2xl">
          <p className="font-mono text-[11.5px] uppercase tracking-[0.16em] text-[#e0ad27]">
            {t.kicker} <span className="mx-1.5 text-white/25">·</span> 2024 – 2026
          </p>
          <h1 className="mt-3.5 font-editorial text-4xl font-bold tracking-[-0.025em] text-[#F4F2EE] sm:text-5xl">
            {t.title}
          </h1>
        </header>

        {/* Minimal hairline underline category filter (no boxed pills) */}
        <nav
          role="tablist"
          aria-label={t.categoriesLabel}
          className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-2 border-b border-white/[0.1]"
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
                className={`relative pb-3.5 text-sm font-medium transition-colors ${
                  active
                    ? 'text-[#F4F2EE]'
                    : 'text-[#8E94A0] hover:text-[#D8DCE4]'
                }`}
              >
                <span>{t.categoryLabels[category]}</span>
                <span
                  className={`ml-1.5 font-mono text-[11px] ${
                    active ? 'text-[#e0ad27]' : 'text-[#626875]'
                  }`}
                >
                  {count}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[#e0ad27]"
                  />
                )}
              </button>
            )
          })}
        </nav>

        {/* Compact, borderless editorial 3-column grid */}
        <div className="mt-10 grid grid-cols-1 gap-x-7 gap-y-11 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((rawProject) => {
            const project = localizeProject(rawProject, locale)
            const interactiveDemo = getInteractiveDemoByProjectId(project.id)

            return (
              <article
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
                aria-label={`${project.title} ${t.openProjectSuffix}`}
                className="group flex cursor-pointer flex-col text-left focus-visible:outline-none"
              >
                {/* Clean 16:10 visual thumbnail */}
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[10px] bg-black/35 ring-1 ring-inset ring-white/[0.09]">
                  {project.visualType === 'image' && project.image ? (
                    <img
                      src={project.image}
                      alt={project.imageAlt ?? project.title}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                    />
                  ) : project.visualType === 'datastream' ? (
                    <div className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                      <DataStreamVisual />
                    </div>
                  ) : (
                    <div className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                      <TopographyVisual />
                    </div>
                  )}
                </div>

                {/* Meta line */}
                <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8E94A0]">
                  <span>{t.categoryLabels[project.category]}</span>
                  <span className="text-white/25">·</span>
                  <span className="font-mono text-[11.5px]">{project.year}</span>
                  {interactiveDemo && (
                    <>
                      <span className="text-white/25">·</span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#e0ad27]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#e0ad27]" />
                        {locale === 'en' ? 'Interactive' : 'İnteraktif'}
                      </span>
                    </>
                  )}
                </div>

                {/* Editorial title */}
                <h2 className="mt-2 font-editorial text-[1.15rem] font-bold leading-snug tracking-[-0.01em] text-[#F4F2EE] transition-colors group-hover:text-[#F2C13D]">
                  {project.title}
                </h2>

                {/* Concise 2-line summary */}
                <p className="mt-2 line-clamp-2 text-[13.5px] leading-[1.6] text-[#9DA3AE]">
                  {project.summary}
                </p>

                {/* Minimal inline actions */}
                <div className="mt-3.5 flex flex-wrap items-center gap-4 text-xs font-medium">
                  {interactiveDemo && onOpenDemo ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        onOpenDemo(interactiveDemo)
                      }}
                      className="inline-flex items-center gap-1.5 text-[#e0ad27] transition-colors hover:text-[#f8d878]"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>{locale === 'en' ? 'Try Live' : 'Canlı Dene'}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  ) : project.url ? (
                    <a
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(event) => event.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[#e0ad27] transition-colors hover:text-[#f8d878]"
                    >
                      <span>{project.repoLabel || project.title}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#B8BCC6] transition-colors group-hover:text-[#F2C13D]">
                      <span>{locale === 'en' ? 'View details' : 'İncele'}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  )}

                  {(interactiveDemo || project.url) && (
                    <span className="text-[#6F7582] transition-colors group-hover:text-[#B8BCC6]">
                      {locale === 'en' ? 'Details' : 'Detaylar'}
                    </span>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
