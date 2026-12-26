'use client'

import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { UI_COPY } from 'app/lib/i18n'
import type { SearchItem } from 'app/lib/search-index'
import { useLanguage } from './language-provider'
import { LanguageSwitch } from './LanguageSwitch'
import { SearchModal } from './SearchModal'

type NavKey = 'hakkimda' | 'projeler' | 'deneyim' | 'hedefler' | 'blog'

function getNavKeyFromPath(pathname: string | null): NavKey {
  if (pathname?.startsWith('/projeler')) return 'projeler'
  if (pathname?.startsWith('/deneyim')) return 'deneyim'
  if (pathname?.startsWith('/hedefler')) return 'hedefler'
  if (pathname?.startsWith('/blog')) return 'blog'
  return 'hakkimda'
}

export function Navbar({ searchIndex = [] }: { searchIndex?: SearchItem[] }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const pathname = usePathname()
  const { locale } = useLanguage()
  const t = UI_COPY[locale].nav

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const [activeKey, setActiveKey] = useState<NavKey>(() =>
    getNavKeyFromPath(pathname)
  )
  const [ringReady, setRingReady] = useState(false)

  const ringRef = useRef<HTMLSpanElement | null>(null)
  const itemRefs = useRef<Record<NavKey, HTMLAnchorElement | null>>({
    hakkimda: null,
    projeler: null,
    deneyim: null,
    hedefler: null,
    blog: null,
  })

  const navItems: { key: NavKey; label: string; href: string }[] = [
    { key: 'hakkimda', label: t.about, href: '/' },
    { key: 'projeler', label: t.projects, href: '/projeler' },
    { key: 'deneyim', label: t.experience, href: '/deneyim' },
    { key: 'hedefler', label: t.goals, href: '/hedefler' },
    { key: 'blog', label: t.blog, href: '/blog' },
  ]

  const placeRing = useCallback((key: NavKey, animate: boolean) => {
    const ring = ringRef.current
    const target = itemRefs.current[key]
    if (!ring || !target) return

    if (!animate) ring.classList.add('no-anim')
    ring.style.width = `${target.offsetWidth}px`
    ring.style.height = `${target.offsetHeight}px`
    ring.style.transform = `translate(${target.offsetLeft}px, ${target.offsetTop}px)`
    setRingReady(true)

    if (!animate) {
      requestAnimationFrame(() => {
        ring.classList.remove('no-anim')
      })
    }
  }, [])

  // Sync active tab with route changes
  useEffect(() => {
    setActiveKey(getNavKeyFromPath(pathname))
  }, [pathname])

  // Animate ring when activeKey changes
  useEffect(() => {
    placeRing(activeKey, ringReady)
  }, [activeKey, placeRing, ringReady])

  // Reposition ring without animation on locale change, resize, or font load
  useEffect(() => {
    placeRing(activeKey, false)
    const onResize = () => placeRing(activeKey, false)
    window.addEventListener('resize', onResize)
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => placeRing(activeKey, false))
    }
    return () => window.removeEventListener('resize', onResize)
  }, [locale, activeKey, placeRing])

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLAnchorElement>,
    index: number
  ) => {
    const step =
      event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const nextItem = navItems[(index + step + navItems.length) % navItems.length]
    const nextEl = itemRefs.current[nextItem.key]
    if (nextEl) {
      nextEl.focus()
      setActiveKey(nextItem.key)
    }
  }

  return (
    <header
      data-scrolled={scrolled ? 'true' : 'false'}
      className="site-header sticky top-0 z-40"
    >
      <div className="mx-auto flex h-[76px] max-w-[1280px] items-center justify-between gap-4 px-5 sm:gap-6 sm:px-8 lg:px-10">
        <Link
          href="/"
          onClick={() => setActiveKey('hakkimda')}
          aria-label="Berat Akarsu — ana sayfa"
          className="brand-wordmark"
        >
          Berat Akarsu
          <span className="brand-wordmark__fill" aria-hidden="true">
            Berat Akarsu
          </span>
        </Link>

        <nav aria-label={t.mainNavLabel} className="top-nav hidden lg:flex">
          <span
            ref={ringRef}
            className="top-nav-ring"
            aria-hidden="true"
            style={{ opacity: ringReady ? 1 : 0 }}
          />
          {navItems.map((item, index) => {
            const isActive = activeKey === item.key

            return (
              <Link
                key={item.key}
                href={item.href}
                ref={(el) => {
                  itemRefs.current[item.key] = el
                }}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveKey(item.key)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className="top-nav-item"
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <SearchModal items={searchIndex} />
          <a
            href="/#iletisim"
            className="hidden min-h-11 items-center justify-center rounded-lg border border-white/[0.12] px-4 py-2 text-sm font-medium text-[#F4F4F6] transition-colors hover:border-[#F2B705]/60 hover:text-[#F2B705] sm:inline-flex"
          >
            {t.contactCta}
          </a>
          <LanguageSwitch />
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label={open ? t.closeMenu : t.openMenu}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.1] text-[#F4F4F6] lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-white/[0.08] bg-[#0C0E12] px-5 py-5 lg:hidden">
          <nav aria-label={t.mobileNavLabel} className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  setActiveKey(item.key)
                  setOpen(false)
                }}
                className={`flex min-h-11 items-center rounded-lg px-3 text-base font-medium transition-colors ${
                  activeKey === item.key
                    ? 'border border-[#F2C13D]/50 bg-[#F2C13D]/10 text-[#F8D878]'
                    : 'text-[#D2D6DF] hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <a
              href="/#iletisim"
              onClick={() => setOpen(false)}
              className="mt-3 flex min-h-11 items-center justify-center rounded-lg bg-[#F2B705] px-5 py-2.5 text-sm font-semibold text-[#08090B]"
            >
              {t.contactCta}
            </a>
          </nav>
        </div>
      )}
    </header>
  )
}
