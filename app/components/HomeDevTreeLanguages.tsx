'use client'

import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Compass,
  GitBranch,
  Minus,
  Plus,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  DEV_TREE_NODE_MAP,
  getChildrenOfNode,
  type DevTreeNode,
  type DevTreeStatus,
} from 'app/components/devtree/devTreeData'
import { NodeIcon } from 'app/components/devtree/NodeIcon'
import { getInteractiveDemoBySlug } from 'app/lib/interactive'
import { CodingProfilesStrip } from './CodingProfilesStrip'
import { InteractiveModal } from './InteractiveModal'
import { useLanguage } from './language-provider'

const EN_NODE_COPY: Record<
  string,
  { summary: string; vibecodingWarning: string; realWorldLink?: string }
> = {
  'prog-languages': {
    summary:
      'Every programming language offers a different memory model, type system, and runtime trade-off. Picking the right language for the right problem is a core sign of engineering maturity.',
    vibecodingWarning:
      'AI often carries habits from one language into another (e.g. forcing dynamic Python patterns into strict TypeScript or C++). Always verify modern language idioms and compiler warnings.',
    realWorldLink: 'C/C++ for systems, TypeScript for web, SQL/Python for data.',
  },
  'lang-c': {
    summary:
      'The high-level systems language closest to hardware; memory addresses, pointer arithmetic, and manual memory management stay directly under your control. It forms the backbone of operating systems, compilers, and embedded software.',
    vibecodingWarning:
      'AI-generated C code frequently introduces buffer overflows, null pointer dereferences, memory leaks, and undefined behavior. Always compile with `-Wall -Wextra` and run AddressSanitizer.',
    realWorldLink: 'Microcontroller drivers and Linux kernel modules.',
  },
  'lang-cpp': {
    summary:
      'A high-performance language combining C-level hardware control with zero-cost abstractions, RAII, and templates. Widely used in game engines, robotics, financial systems, and high-throughput servers.',
    vibecodingWarning:
      'AI often falls back to legacy C++98/03 raw `new/delete` and skips `std::unique_ptr` / RAII. Always check ownership semantics, copy overhead, and dangling references.',
    realWorldLink: 'ROS 2 nodes, real-time computer vision, and game engines.',
  },
  'lang-python': {
    summary:
      'A readable, dynamic language backed by a rich ecosystem. The go-to standard for data science, AI, automation scripts, and rapid backend prototyping.',
    vibecodingWarning:
      'AI frequently writes mutable default arguments (`def f(x=[])`), omits type hints, or swallows errors with `except Exception: pass`. Always audit virtual environments (venv/uv), pinned dependencies, and memory usage.',
    realWorldLink: 'FastAPI services, data pipelines, and AI agent scripts.',
  },
  'lang-java': {
    summary:
      'A strongly typed object-oriented language running on the JVM with a mature enterprise ecosystem. Heavily used in large-scale banking, e-commerce, and distributed backend systems.',
    vibecodingWarning:
      'LLMs can produce unnecessary boilerplate, outdated Java 8 patterns, or broken `equals/hashCode` implementations. Review modern Java features (records, pattern matching) and null safety (`Optional`).',
    realWorldLink: 'Enterprise microservices built with Spring Boot.',
  },
  'lang-ts-js': {
    summary:
      'JavaScript is the universal language of web browsers and Node.js; TypeScript layers static type safety on top so bugs are caught at compile time in large codebases. Together they form the backbone of modern full-stack web development.',
    vibecodingWarning:
      'When hitting a type error, AI tends to hide it with `any`, `as unknown as X`, or `@ts-ignore`. Keep `strict: true` enabled and verify async `Promise` error handling and `undefined` paths.',
    realWorldLink: 'Next.js App Router portfolio, interactive maps, and Node.js APIs.',
  },
  'lang-sql': {
    summary:
      'The language for defining schemas, querying, and enforcing integrity in relational databases. It requires set-based thinking and is one of the biggest drivers of real-world application performance.',
    vibecodingWarning:
      'AI easily generates N+1 ORM queries, missing `WHERE` clauses, or unindexed `SELECT *` scans. Always inspect query plans with `EXPLAIN ANALYZE` and verify column types before production.',
    realWorldLink: 'PostgreSQL reporting queries, analytical views, and migrations.',
  },
}

const STATUS_META: Record<
  DevTreeStatus,
  { labelTr: string; labelEn: string; color: string; badgeClass: string; glow: string }
> = {
  mastered: {
    labelTr: 'Hakimim',
    labelEn: 'Mastered',
    color: '#10B981',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    glow: '0 0 8px rgba(16, 185, 129, 0.55)',
  },
  learning: {
    labelTr: 'Öğreniyorum',
    labelEn: 'Learning',
    color: '#F59E0B',
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    glow: '0 0 8px rgba(245, 158, 11, 0.5)',
  },
  planned: {
    labelTr: 'Planlandı',
    labelEn: 'Planned',
    color: '#64748B',
    badgeClass: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
    glow: 'none',
  },
}

export function HomeDevTreeLanguages() {
  const { locale } = useLanguage()
  const [isExpanded, setIsExpanded] = useState(true)
  const [selectedId, setSelectedId] = useState<string>('lang-python')
  const [isModalOpen, setIsModalOpen] = useState(false)

  const languagesRoot = DEV_TREE_NODE_MAP['prog-languages']
  const languageNodes = useMemo(
    () => getChildrenOfNode('prog-languages'),
    []
  )
  const devTreeDemo = useMemo(() => getInteractiveDemoBySlug('devtree') ?? null, [])

  const selectedNode: DevTreeNode | undefined =
    DEV_TREE_NODE_MAP[selectedId] ?? languageNodes[0] ?? languagesRoot

  if (!languagesRoot || languageNodes.length === 0 || !selectedNode) {
    return null
  }

  const selectedStatus = STATUS_META[selectedNode.status]
  const enCopy = locale === 'en' ? EN_NODE_COPY[selectedNode.id] : undefined
  const activeSummary = enCopy?.summary ?? selectedNode.summary
  const activeWarning = enCopy?.vibecodingWarning ?? selectedNode.vibecodingWarning
  const activeRealWorldLink = enCopy?.realWorldLink ?? selectedNode.realWorldLink
  const rowCount = languageNodes.length
  const svgHeight = 360
  const centerY = svgHeight / 2

  return (
    <>
      <section className="border-t border-white/[0.08] py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          {/* Header Row */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#e0ad27]">
                {locale === 'en'
                  ? 'DevTree · Beyond Vibecoding'
                  : 'DevTree · Beyond Vibecoding'}
              </p>
              <h2 className="mt-2 font-editorial text-2xl font-bold tracking-[-0.02em] text-[#F4F2EE] sm:text-3xl">
                {locale === 'en'
                  ? 'Languages & Engineering Notes.'
                  : 'Kullandığım Diller.'}
              </h2>
            </div>

            {devTreeDemo && (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#A1A6B2] transition-colors hover:text-[#F2C13D]"
              >
                <span>
                  {locale === 'en'
                    ? 'Open full DevTree (8 branches)'
                    : 'Tüm DevTree haritasını aç (8 dal)'}
                </span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            )}
          </div>

          {/* 2-Column Interactive Stage */}
          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
            {/* Left: Interactive Mini Tree Canvas */}
            <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.09] bg-[#081215] p-5 sm:p-6 lg:col-span-7">
              {/* Deep Petrol + Gold Studio Glow & Dot Matrix */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 75% 60% at 50% -8%, rgba(22, 86, 102, 0.48), transparent 72%), radial-gradient(circle at 18% 52%, rgba(224, 173, 39, 0.13), transparent 55%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-75"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 1px 1px, rgba(224, 173, 39, 0.17) 1px, transparent 0)',
                  backgroundSize: '24px 24px',
                }}
              />

              {/* Desktop / Tablet Horizontal Tree */}
              <div className="relative z-10 hidden sm:flex sm:min-h-[368px] sm:items-center sm:justify-center">
                <div className="flex w-full max-w-[600px] items-center">
                  {/* Root Node: Languages */}
                  <div className="w-[210px] shrink-0">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedId(languagesRoot.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setSelectedId(languagesRoot.id)
                        }
                      }}
                      className={`group relative flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-3.5 py-3 backdrop-blur-md transition-all duration-200 ${
                        selectedId === languagesRoot.id
                          ? 'border-[#e0ad27] bg-[#11252b]/95 shadow-[0_0_24px_-6px_rgba(224,173,39,0.45)]'
                          : 'border-white/15 bg-[#0c1a1f]/90 hover:border-white/25 hover:bg-[#102229]/95'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-blue-400/35 bg-blue-400/12 text-blue-400">
                          <NodeIcon
                            nodeId={languagesRoot.id}
                            category={languagesRoot.category}
                            className="h-3.5 w-3.5"
                          />
                        </span>
                        <span className="truncate text-[13.5px] font-semibold tracking-tight text-slate-100">
                          {languagesRoot.title}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: STATUS_META[languagesRoot.status].color,
                          }}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setIsExpanded((prev) => !prev)
                          }}
                          aria-expanded={isExpanded}
                          aria-label={
                            isExpanded
                              ? 'Alt dilleri kapat'
                              : `${rowCount} dili göster`
                          }
                          title={isExpanded ? 'Kapat' : 'Genişlet'}
                          className={`inline-flex h-5 items-center gap-1 rounded-md border px-1.5 font-mono text-[10px] font-medium transition ${
                            isExpanded
                              ? 'border-blue-400/40 bg-blue-400/15 text-blue-300 hover:bg-blue-400/25'
                              : 'border-white/15 bg-white/[0.05] text-slate-300 hover:border-[#e0ad27]/50 hover:text-[#e0ad27]'
                          }`}
                        >
                          <span>{rowCount}</span>
                          {isExpanded ? (
                            <Minus className="h-2.5 w-2.5 stroke-[2.5]" />
                          ) : (
                            <Plus className="h-2.5 w-2.5 stroke-[2.5]" />
                          )}
                        </button>
                      </div>

                      {/* Right connector anchor dot */}
                      <span
                        aria-hidden="true"
                        className="absolute -right-[4px] top-1/2 h-2 w-2 -translate-y-1/2 rounded-full border border-[#60A5FA] bg-[#60A5FA]"
                      />
                    </div>
                  </div>

                  {/* Curved Cubic Bezier SVG Connectors */}
                  <div
                    className={`shrink-0 overflow-hidden transition-all duration-300 ease-out ${
                      isExpanded ? 'w-[86px] opacity-100' : 'w-0 opacity-0'
                    }`}
                  >
                    <svg
                      viewBox={`0 0 86 ${svgHeight}`}
                      className="h-[360px] w-[86px]"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      {languageNodes.map((lang, idx) => {
                        const targetY =
                          ((idx + 0.5) / rowCount) * svgHeight
                        const isActive = selectedId === lang.id
                        return (
                          <path
                            key={lang.id}
                            d={`M 0 ${centerY} C 42 ${centerY}, 44 ${targetY}, 86 ${targetY}`}
                            fill="none"
                            stroke={isActive ? '#e0ad27' : 'rgba(96, 165, 250, 0.36)'}
                            strokeWidth={isActive ? 2.2 : 1.3}
                            style={{
                              transition: 'stroke 200ms ease, stroke-width 200ms ease',
                              filter: isActive
                                ? 'drop-shadow(0 0 5px rgba(224, 173, 39, 0.55))'
                                : undefined,
                            }}
                          />
                        )
                      })}
                    </svg>
                  </div>

                  {/* Right Column: 6 Language Leaf Nodes */}
                  <div
                    className={`min-w-0 flex-1 overflow-hidden transition-all duration-300 ease-out ${
                      isExpanded
                        ? 'max-w-[304px] opacity-100'
                        : 'pointer-events-none max-w-0 opacity-0'
                    }`}
                  >
                    <div className="flex h-[360px] flex-col justify-between py-1">
                      {languageNodes.map((lang) => {
                        const isActive = selectedId === lang.id
                        const st = STATUS_META[lang.status]
                        return (
                          <button
                            key={lang.id}
                            type="button"
                            onClick={() => setSelectedId(lang.id)}
                            className={`group relative flex h-[48px] w-full items-center justify-between gap-2.5 rounded-lg border px-3 text-left backdrop-blur-md transition-all duration-200 ${
                              isActive
                                ? 'border-[#e0ad27] bg-[#11252b]/95 shadow-[0_0_20px_-6px_rgba(224,173,39,0.42)]'
                                : 'border-white/10 bg-[#0c1a1f]/88 hover:border-white/20 hover:bg-[#102229]/95'
                            }`}
                          >
                            {/* Left connector anchor dot */}
                            <span
                              aria-hidden="true"
                              className="absolute -left-[4px] top-1/2 h-2 w-2 -translate-y-1/2 rounded-full border transition-colors"
                              style={{
                                borderColor: isActive ? '#e0ad27' : '#334155',
                                backgroundColor: isActive ? '#e0ad27' : '#0c1a1f',
                              }}
                            />

                            {/* Left accent bar when selected */}
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-[#e0ad27]"
                              />
                            )}

                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.04]">
                                <NodeIcon
                                  nodeId={lang.id}
                                  category={lang.category}
                                  className="h-3.5 w-3.5"
                                />
                              </span>
                              <span
                                className={`truncate text-[12.5px] transition-colors ${
                                  isActive
                                    ? 'font-semibold text-white'
                                    : 'font-normal text-slate-200 group-hover:text-white'
                                }`}
                              >
                                {lang.title}
                              </span>
                            </div>

                            <span
                              title={locale === 'en' ? st.labelEn : st.labelTr}
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{
                                backgroundColor: st.color,
                                boxShadow: st.glow,
                              }}
                            />
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Mobile Compact Interactive Tree */}
              <div className="relative z-10 flex flex-col gap-3 sm:hidden">
                <div className="flex items-center justify-between rounded-xl border border-white/15 bg-[#0c1a1f]/90 px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedId(languagesRoot.id)}
                    className="flex items-center gap-2 text-left"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-blue-400/35 bg-blue-400/12 text-blue-400">
                      <NodeIcon
                        nodeId={languagesRoot.id}
                        category={languagesRoot.category}
                        className="h-3.5 w-3.5"
                      />
                    </span>
                    <span className="text-sm font-semibold text-slate-100">
                      {languagesRoot.title}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsExpanded((prev) => !prev)}
                    className="inline-flex h-6 items-center gap-1 rounded-md border border-blue-400/35 bg-blue-400/15 px-2 font-mono text-[11px] text-blue-300"
                  >
                    <span>{rowCount}</span>
                    {isExpanded ? (
                      <Minus className="h-3 w-3" />
                    ) : (
                      <Plus className="h-3 w-3" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="grid grid-cols-2 gap-2">
                    {languageNodes.map((lang) => {
                      const isActive = selectedId === lang.id
                      const st = STATUS_META[lang.status]
                      return (
                        <button
                          key={lang.id}
                          type="button"
                          onClick={() => setSelectedId(lang.id)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
                            isActive
                              ? 'border-[#e0ad27] bg-[#11252b]/95 text-white'
                              : 'border-white/10 bg-[#0c1a1f]/88 text-slate-200'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <NodeIcon
                              nodeId={lang.id}
                              category={lang.category}
                              className="h-3.5 w-3.5 shrink-0"
                            />
                            <span className="truncate text-xs font-medium">
                              {lang.title}
                            </span>
                          </div>
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: st.color }}
                          />
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Bottom Status Legend */}
              <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3.5 text-[11px] text-slate-400">
                <div className="flex items-center gap-3.5">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full bg-[#10B981]"
                      style={{ boxShadow: '0 0 6px rgba(16,185,129,0.55)' }}
                    />
                    <span>{locale === 'en' ? 'Mastered' : 'Hakimim'}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full bg-[#F59E0B]"
                      style={{ boxShadow: '0 0 6px rgba(245,158,11,0.5)' }}
                    />
                    <span>{locale === 'en' ? 'Learning' : 'Öğreniyorum'}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#64748B]" />
                    <span>{locale === 'en' ? 'Planned' : 'Planlandı'}</span>
                  </span>
                </div>
                <span className="font-mono text-[10px] text-slate-500">
                  {locale === 'en'
                    ? 'Click any node to inspect'
                    : 'Detay için bir dile tıkla'}
                </span>
              </div>
            </div>

            {/* Right: Live Concept & Vibecoding Warning Detail Panel */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/[0.09] bg-[#0a171b]/88 p-5 backdrop-blur-md sm:p-6 lg:col-span-5">
              <div>
                {/* Top Meta & Title */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/[0.04]">
                      <NodeIcon
                        nodeId={selectedNode.id}
                        category={selectedNode.category}
                        className="h-5 w-5"
                      />
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-semibold leading-tight text-[#F4F4F6]">
                        {selectedNode.title}
                      </h3>
                      <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-slate-400">
                        DevTree · Programming
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${selectedStatus.badgeClass}`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: selectedStatus.color }}
                    />
                    {locale === 'en'
                      ? selectedStatus.labelEn
                      : selectedStatus.labelTr}
                  </span>
                </div>

                {/* Summary */}
                <div className="mt-5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <BookOpen className="h-3.5 w-3.5 text-[#e0ad27]" />
                    <span>{locale === 'en' ? 'Overview' : 'Bu Nedir?'}</span>
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-slate-200/95">
                    {activeSummary}
                  </p>
                </div>

                {/* Vibecoding Warning */}
                <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-500/[0.07] p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span>
                      {locale === 'en'
                        ? 'Vibecoding Warning'
                        : 'Vibecoding Uyarısı'}
                    </span>
                  </div>
                  <p className="text-[12.5px] leading-relaxed text-amber-100/90">
                    {activeWarning}
                  </p>
                </div>

                {/* Real World Link */}
                {activeRealWorldLink && (
                  <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5">
                    <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-400" />
                    <p className="text-xs leading-relaxed text-slate-300">
                      <span className="font-medium text-slate-200">
                        {locale === 'en' ? 'Context: ' : 'Pratik Bağlam: '}
                      </span>
                      {activeRealWorldLink}
                    </p>
                  </div>
                )}
              </div>

              {/* Footer CTA -> Full Interactive DevTree Modal */}
              {devTreeDemo && (
                <div className="mt-5 border-t border-white/[0.08] pt-4">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(true)}
                    className="group flex w-full items-center justify-between rounded-xl border border-[#e0ad27]/35 bg-[#e0ad27]/10 px-4 py-2.5 text-left transition hover:border-[#e0ad27]/65 hover:bg-[#e0ad27]/16"
                  >
                    <div className="flex items-center gap-2.5">
                      <GitBranch className="h-4 w-4 text-[#e0ad27]" />
                      <span className="text-xs font-semibold text-[#F4F2EE]">
                        {locale === 'en'
                          ? 'Explore Full DevTree Map (8 Branches)'
                          : 'Tüm DevTree Haritasını Keşfet (8 Ana Dal)'}
                      </span>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#e0ad27] transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <CodingProfilesStrip className="mt-8" />
        </div>
      </section>

      <InteractiveModal
        demo={isModalOpen ? devTreeDemo : null}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  )
}
