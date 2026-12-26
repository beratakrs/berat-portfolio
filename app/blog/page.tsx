import type { Metadata } from 'next'
import { getBlogPosts } from 'app/blog/utils'
import { BlogPageClient } from 'app/components/blog-list-client'
import { baseUrl } from 'app/sitemap'

const ogImage = `${baseUrl}/og?room=blog&kicker=YAZILAR&title=${encodeURIComponent('Yazılar')}&subtitle=${encodeURIComponent('Teknoloji, mühendislik, kişisel düşünceler ve dizi/film incelemeleri.')}`

export const metadata: Metadata = {
  title: 'Yazılar',
  description:
    'Kendi fikirlerim, teknoloji ve mühendislik üzerine notlarım ve dizi/film incelemelerim.',
  openGraph: {
    title: 'Yazılar | Berat Akarsu',
    description:
      'Kendi fikirlerim, teknoloji ve mühendislik üzerine notlarım ve dizi/film incelemelerim.',
    images: [{ url: ogImage, width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    images: [ogImage],
  },
}

export default function Page() {
  const allBlogs = getBlogPosts()
    .sort((a, b) =>
      new Date(a.metadata.publishedAt) > new Date(b.metadata.publishedAt)
        ? -1
        : 1
    )
    .map((post) => ({
      slug: post.slug,
      title: post.metadata.title,
      publishedAt: post.metadata.publishedAt,
      summary: post.metadata.summary,
      category: post.metadata.category,
      image: post.metadata.image,
      readingMinutes: post.readingMinutes,
    }))

  return <BlogPageClient posts={allBlogs} />
}
