'use client'

import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'
import { LanguageSwitch } from './LanguageSwitch'

type NavKey = 'projeler' | 'yaklasim' | 'deneyim' | 'hedefler' | 'blog'

function getInitialNavKey(pathname: string | null): NavKey {
  if (pathname?.startsWith('/blog')) return 'blog'
  if (pathname?.startsWith('/hedefler')) return 'hedefler'
  return 'projeler'
}

export function Navbar() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { locale } = useLanguage()
  const t = UI_COPY[locale].nav

  const [activeKey, setActiveKey] = useState<NavKey>(() =>
    getInitialNavKey(pathname)
  )
  const [ringReady, setRingReady] = useState(false)

  const ringRef = useRef<HTMLSpanElement | null>(null)
  const itemRefs = useRef<Record<NavKey, HTMLAnchorElement | null>>({
    projeler: null,
    yaklasim: null,
    deneyim: null,
    hedefler: null,
    blog: null,
  })

  const navItems: { key: NavKey; label: string; href: string }[] = [
    { key: 'projeler', label: t.projects, href: '/#projeler' },
    { key: 'yaklasim', label: t.approach, href: '/#yaklasim' },
    { key: 'deneyim', label: t.experience, href: '/#deneyim' },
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
    if (pathname?.startsWith('/blog')) {
      setActiveKey('blog')
    } else if (pathname?.startsWith('/hedefler')) {
      setActiveKey('hedefler')
    } else if (pathname === '/') {
      const hash = window.location.hash.replace('#', '')
      if (hash === 'yaklasim' || hash === 'deneyim' || hash === 'projeler') {
        setActiveKey(hash)
      } else {
        setActiveKey('projeler')
      }
    }
  }, [pathname])

  // Track visible section while scrolling on home page
  useEffect(() => {
    if (pathname !== '/') return

    const sectionIds: ('projeler' | 'yaklasim' | 'deneyim')[] = [
      'projeler',
      'yaklasim',
      'deneyim',
    ]

    const onScroll = () => {
      const scrollMarker = window.scrollY + 180
      let current: 'projeler' | 'yaklasim' | 'deneyim' = 'projeler'

      for (const id of sectionIds) {
        const el = document.getElementById(id)
        if (el && el.offsetTop <= scrollMarker) {
          current = id
        }
      }

      setActiveKey((prev) => (prev === current ? prev : current))
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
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
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#08090B]/90 backdrop-blur-md">
      <div className="mx-auto flex h-[76px] max-w-[1280px] items-center justify-between gap-4 px-5 sm:gap-8 sm:px-8 lg:px-10">
        <a
          href="/#ust"
          onClick={() => setActiveKey('projeler')}
          className="font-display text-lg font-semibold tracking-tight text-[#F4F4F6] transition-colors hover:text-[#F2B705]"
        >
          Berat Akarsu
        </a>

        <nav aria-label={t.mainNavLabel} className="top-nav hidden md:flex">
          <span
            ref={ringRef}
            className="top-nav-ring"
            aria-hidden="true"
            style={{ opacity: ringReady ? 1 : 0 }}
          />
          {navItems.map((item, index) => {
            const isActive = activeKey === item.key
            const isRoute = !item.href.startsWith('/#')

            if (isRoute) {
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
            }

            return (
              <a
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
              </a>
            )
          })}
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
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
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.1] text-[#F4F4F6] md:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-white/[0.08] bg-[#0C0E12] px-5 py-5 md:hidden">
          <nav aria-label={t.mobileNavLabel} className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isRoute = !item.href.startsWith('/#')
              const className = `flex min-h-11 items-center rounded-lg px-3 text-base font-medium transition-colors ${
                activeKey === item.key
                  ? 'border border-[#F2C13D]/50 bg-[#F2C13D]/10 text-[#F8D878]'
                  : 'text-[#D2D6DF] hover:bg-white/[0.05] hover:text-white'
              }`

              if (isRoute) {
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      setActiveKey(item.key)
                      setOpen(false)
                    }}
                    className={className}
                  >
                    {item.label}
                  </Link>
                )
              }

              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setActiveKey(item.key)
                    setOpen(false)
                  }}
                  className={className}
                >
                  {item.label}
                </a>
              )
            })}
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
