'use client'

import { usePathname } from 'next/navigation'
import { Navbar } from './nav'
import Footer from './footer'
import { MotionProvider } from './motion-provider'
import { LanguageProvider } from './language-provider'

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isCms = pathname?.startsWith('/keystatic')

  if (isCms) {
    return <>{children}</>
  }

  return (
    <LanguageProvider>
      <MotionProvider>
        <div className="flex min-h-screen min-w-0 flex-col">
          <Navbar />
          <div className="flex-1">{children}</div>
          <div className="mx-auto w-full max-w-[1280px] px-5 sm:px-8 lg:px-10">
            <Footer />
          </div>
        </div>
      </MotionProvider>
    </LanguageProvider>
  )
}
