import { getBlogPosts } from 'app/blog/utils'
import { BlogPageClient } from 'app/components/blog-list-client'

export const metadata = {
  title: 'Yazılar',
  description:
    'Kendi fikirlerim, teknoloji ve mühendislik üzerine notlarım ve dizi/film incelemelerim.',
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
