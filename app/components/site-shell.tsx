'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import type { SearchItem } from 'app/lib/search-index'
import { Navbar } from './nav'
import Footer from './footer'
import { MotionProvider } from './motion-provider'
import { LanguageProvider } from './language-provider'

function getRoomFromPath(pathname: string | null): string {
  if (!pathname || pathname === '/') return 'home'
  if (pathname.startsWith('/projeler')) return 'projects'
  if (pathname.startsWith('/deneyim')) return 'experience'
  if (pathname.startsWith('/hedefler')) return 'goals'
  if (pathname.startsWith('/blog')) return 'blog'
  return 'home'
}

export function SiteShell({
  children,
  searchIndex = [],
}: {
  children: React.ReactNode
  searchIndex?: SearchItem[]
}) {
  const pathname = usePathname()
  const isStandalone =
    pathname?.startsWith('/keystatic') || pathname?.startsWith('/demos/')
  const room = getRoomFromPath(pathname)

  useEffect(() => {
    if (isStandalone) {
      delete document.documentElement.dataset.room
      return
    }
    const isArticlePage = Boolean(
      pathname && pathname.startsWith('/blog/') && pathname.length > '/blog/'.length
    )
    if (!isArticlePage) {
      document.documentElement.dataset.room = room
    }
  }, [isStandalone, pathname, room])

  if (isStandalone) {
    return <>{children}</>
  }

  return (
    <LanguageProvider>
      <MotionProvider>
        <div className="room-ambient" aria-hidden="true" />
        <div className="room-grain" aria-hidden="true" />
        <div className="relative z-10 flex min-h-screen min-w-0 flex-col">
          <Navbar searchIndex={searchIndex} />
          <div className="flex-1">{children}</div>
          <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-10">
            <Footer />
          </div>
        </div>
      </MotionProvider>
    </LanguageProvider>
  )
}
