import { getBlogPosts } from 'app/blog/utils'
import { BlogPageClient } from 'app/components/blog-list-client'

export const metadata = {
  title: 'Blog',
  description: 'Web geliştirme, mimari ve öğrendiklerim üzerine notlar.',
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
    }))

  return <BlogPageClient posts={allBlogs} />
}
