import type { Metadata } from 'next'
import { getBlogPosts } from 'app/blog/utils'
import { GoalsPageClient } from 'app/components/goals-page-client'
import { getBooks, getGoals } from 'app/lib/content'
import { baseUrl } from 'app/sitemap'

const ogImage = `${baseUrl}/og?room=goals&kicker=YOL%20HAR%C4%B0TASI%20%C2%B7%202027&title=${encodeURIComponent('2027 Hedeflerim')}&subtitle=${encodeURIComponent('2027 yılı ürün, yazılım, okuma ve yazma hedeflerim.')}`

export const metadata: Metadata = {
  title: '2027 Hedeflerim',
  description:
    '2027 yılı ürün, yazılım ve kişisel gelişim hedeflerim ve ilerleme durumları.',
  openGraph: {
    title: '2027 Hedeflerim | Berat Akarsu',
    description:
      '2027 yılı ürün, yazılım ve kişisel gelişim hedeflerim ve ilerleme durumları.',
    images: [{ url: ogImage, width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    images: [ogImage],
  },
}

export default function GoalsPage() {
  const goals = getGoals()
  const articleCount = getBlogPosts().length
  const books = getBooks()

  return (
    <GoalsPageClient
      goals={goals}
      articleCount={articleCount}
      books={books}
    />
  )
}
