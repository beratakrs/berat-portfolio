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
    title: 'Berat Akarsu — Yazılım Geliştirici',
    description:
      'Ege Üniversitesi Bilgisayar Mühendisliği (%100 İngilizce) öğrencisi. Full-stack web platformları ve otonom araç yazılımları geliştiriyorum.',
    url: baseUrl,
    siteName: 'Berat Akarsu',
    locale: 'tr_TR',
    type: 'website',
    images: [
      {
        url: `${baseUrl}/og?room=home&kicker=YAZILIM%20GEL%C4%B0%C5%9ET%C4%B0R%C4%B0C%C4%B0&title=Berat%20Akarsu&subtitle=Full-stack%20web%20platformlar%C4%B1%20ve%20otonom%20ara%C3%A7%20yaz%C4%B1l%C4%B1mlar%C4%B1`,
        width: 1200,
        height: 630,
        alt: 'Berat Akarsu',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Berat Akarsu — Yazılım Geliştirici',
    description:
      'Full-stack web platformları ve otonom araç yazılımları geliştiriyorum.',
    images: [
      `${baseUrl}/og?room=home&kicker=YAZILIM%20GEL%C4%B0%C5%9ET%C4%B0R%C4%B0C%C4%B0&title=Berat%20Akarsu&subtitle=Full-stack%20web%20platformlar%C4%B1%20ve%20otonom%20ara%C3%A7%20yaz%C4%B1l%C4%B1mlar%C4%B1`,
    ],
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
  const personJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Berat Akarsu',
    url: baseUrl,
    email: 'mailto:beratakarsu2541@gmail.com',
    jobTitle: 'Computer Engineering Student & Software Developer',
    description:
      'Ege Üniversitesi Bilgisayar Mühendisliği (%100 İngilizce) öğrencisi. Full-stack web platformları ve otonom araç yazılımları geliştiriyorum.',
    affiliation: {
      '@type': 'CollegeOrUniversity',
      name: 'Ege University',
    },
    sameAs: [
      'https://github.com/beratakrs',
      'https://www.linkedin.com/in/berat-akarsu-02b9bb223',
      'https://leetcode.com/u/lioberat/',
      'https://www.codewars.com/users/lioberat',
      'https://www.hackerrank.com/profile/beratakarsu2541',
    ],
    knowsAbout: [
      'Full-Stack Web Development',
      'Next.js',
      'TypeScript',
      'Python',
      'Autonomous Vehicles',
      'ROS 2',
      'PID Control',
      '2D LiDAR',
    ],
  }

  return (
    <html
      lang="tr"
      data-room="home"
      className={`${inter.variable} ${jetbrainsMono.variable} ${anton.variable} ${fraunces.variable} ${lora.variable} dark text-[#F4F4F6]`}
    >
      <body className="antialiased min-h-screen font-sans selection:bg-[#F2B705] selection:text-[#08090B]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        <SiteShell searchIndex={searchIndex}>{children}</SiteShell>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
