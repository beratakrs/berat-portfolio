import './global.css'
import type { Metadata } from 'next'
import { Bebas_Neue } from 'next/font/google'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { SiteShell } from './components/site-shell'
import { baseUrl } from './sitemap'

const bebasNeue = Bebas_Neue({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-bebas-neue',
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
  return (
    <html
      lang="tr"
      className={`${bebasNeue.variable} dark text-[#F4F4F6] bg-[#08090B]`}
    >
      <body className="antialiased min-h-screen font-sans selection:bg-[#F2B705] selection:text-[#08090B]">
        <SiteShell>{children}</SiteShell>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
