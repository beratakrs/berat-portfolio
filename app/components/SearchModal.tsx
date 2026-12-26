'use client'

import {
  ArrowRight,
  BookOpen,
  FileText,
  FolderKanban,
  Search,
  Target,
  X,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { UI_COPY } from 'app/lib/i18n'
import type { SearchItem, SearchItemType } from 'app/lib/search-index'
import { useLanguage } from './language-provider'

const GROUP_ORDER: SearchItemType[] = ['article', 'project', 'goal', 'book']

function GroupIcon({ type }: { type: SearchItemType }) {
  switch (type) {
    case 'article':
      return <FileText className="h-4 w-4 shrink-0 text-[#e0ad27]" />
    case 'project':
      return <FolderKanban className="h-4 w-4 shrink-0 text-[#7dd3fc]" />
    case 'goal':
      return <Target className="h-4 w-4 shrink-0 text-[#34d399]" />
    case 'book':
      return <BookOpen className="h-4 w-4 shrink-0 text-[#c4b5fd]" />
  }
}

export function SearchModal({ items }: { items: SearchItem[] }) {
  const router = useRouter()
  const { locale } = useLanguage()
  const t = UI_COPY[locale].search

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Lock body scroll & autofocus input when open
  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
    return () => {
      cancelAnimationFrame(frame)
      document.body.style.overflow = ''
    }
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR')
    if (!q) return items.slice(0, 12)
    return items.filter((item) => {
      const haystack = [item.title, item.subtitle, item.meta, item.keywords]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('tr-TR')
      return haystack.includes(q)
    })
  }, [items, query])

  const grouped = useMemo(() => {
    const groups: { type: SearchItemType; items: SearchItem[] }[] = []
    for (const type of GROUP_ORDER) {
      const groupItems = filtered.filter((item) => item.type === type)
      if (groupItems.length > 0) {
        groups.push({ type, items: groupItems })
      }
    }
    return groups
  }, [filtered])

  const flatList = useMemo(
    () => grouped.flatMap((group) => group.items),
    [grouped]
  )

  useEffect(() => {
    setActiveIndex(0)
  }, [query, open])

  const navigateTo = (item: SearchItem) => {
    setOpen(false)
    setQuery('')
    router.push(item.href)
  }

  const handleModalKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      return
    }
    if (flatList.length === 0) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((prev) => (prev + 1) % flatList.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((prev) => (prev - 1 + flatList.length) % flatList.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const selected = flatList[activeIndex]
      if (selected) navigateTo(selected)
    }
  }

  let runningIndex = -1

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.buttonLabel}
        title={`${t.buttonLabel} (Ctrl+K)`}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#B8BCC6] transition-colors hover:bg-white/[0.06] hover:text-[#F2C13D]"
      >
        <Search className="h-[18px] w-[18px]" strokeWidth={1.85} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.buttonLabel}
          onKeyDown={handleModalKeyDown}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/[0.11] bg-[#101217]/95 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.95)]"
          >
            {/* Input header */}
            <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[#e0ad27]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.placeholder}
                className="w-full bg-transparent text-sm text-[#F4F2EE] placeholder:text-[#7A7F8C] focus:outline-none sm:text-[15px]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Temizle"
                  className="rounded-md p-1 text-[#8B8F9A] transition-colors hover:text-[#F4F2EE]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="hidden rounded border border-white/[0.1] px-1.5 py-0.5 font-mono text-[10px] text-[#8B8F9A] transition-colors hover:text-[#F4F2EE] sm:inline-block"
              >
                ESC
              </button>
            </div>

            {/* Results */}
            <div className="max-h-[56vh] overflow-y-auto px-2 py-2.5">
              {grouped.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-[#8B8F9A]">
                  {t.empty}
                </p>
              ) : (
                grouped.map((group) => (
                  <div key={group.type} className="mb-3 last:mb-0">
                    <p className="px-3 pb-1.5 pt-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#7A7F8C]">
                      {t.groups[group.type]}
                    </p>
                    <ul className="space-y-0.5">
                      {group.items.map((item) => {
                        runningIndex += 1
                        const currentIdx = runningIndex
                        const isSelected = currentIdx === activeIndex

                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onMouseEnter={() => setActiveIndex(currentIdx)}
                              onClick={() => navigateTo(item)}
                              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                                isSelected
                                  ? 'bg-white/[0.07] text-[#F4F2EE]'
                                  : 'text-[#C8CCD6] hover:bg-white/[0.04]'
                              }`}
                            >
                              <GroupIcon type={item.type} />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="truncate text-sm font-medium text-[#F4F2EE]">
                                    {item.title}
                                  </span>
                                  {item.meta && (
                                    <span className="shrink-0 font-mono text-[10.5px] text-[#8B8F9A]">
                                      · {item.meta}
                                    </span>
                                  )}
                                </div>
                                {item.subtitle && (
                                  <p className="mt-0.5 truncate text-xs text-[#8B8F9A]">
                                    {item.subtitle}
                                  </p>
                                )}
                              </div>
                              <ArrowRight
                                className={`h-3.5 w-3.5 shrink-0 transition-all ${
                                  isSelected
                                    ? 'translate-x-0 text-[#e0ad27] opacity-100'
                                    : '-translate-x-1 opacity-0'
                                }`}
                              />
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))
              )}
            </div>

            {/* Footer hint */}
            <div className="hidden items-center justify-between border-t border-white/[0.07] px-4 py-2.5 font-mono text-[10.5px] text-[#7A7F8C] sm:flex">
              <span>{t.hint}</span>
              <span>⌘K</span>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
