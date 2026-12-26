import './global.css'
import type { Metadata } from 'next'
import { Anton, Fraunces, Inter, JetBrains_Mono, Lora } from 'next/font/google'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { SiteShell } from './components/site-shell'
import { getSearchIndex } from './lib/search-index'
import { baseUrl } from './sitemap'

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-inter',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
})

const anton = Anton({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-anton',
  display: 'swap',
})

const fraunces = Fraunces({
  weight: ['600', '700', '800'],
  subsets: ['latin', 'latin-ext'],
  variable: '--font-fraunces',
  display: 'swap',
})

const lora = Lora({
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  subsets: ['latin', 'latin-ext'],
  variable: '--font-lora',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: 'Berat Akarsu — Yazılım Geliştirici',
    template: '%s | Berat Akarsu',
  },
  description:
    'Ege Üniversitesi Bilgisayar Mühendisliği (%100 İngilizce) öğrencisi. Full-stack web platformları ve otonom araç yazılımları geliştiriyorum.',
  openGraph: {
    title: 'Berat Akarsu',
    description:
      'Ege Üniversitesi Bilgisayar Mühendisliği (%100 İngilizce) öğrencisi. Full-stack web platformları ve otonom araç yazılımları geliştiriyorum.',
    url: baseUrl,
    siteName: 'Berat Akarsu',
    locale: 'tr_TR',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const searchIndex = getSearchIndex()

  return (
    <html
      lang="tr"
      data-room="home"
      className={`${inter.variable} ${jetbrainsMono.variable} ${anton.variable} ${fraunces.variable} ${lora.variable} dark text-[#F4F4F6]`}
    >
      <body className="antialiased min-h-screen font-sans selection:bg-[#F2B705] selection:text-[#08090B]">
        <SiteShell searchIndex={searchIndex}>{children}</SiteShell>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
