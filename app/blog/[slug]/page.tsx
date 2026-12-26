import { notFound } from 'next/navigation'
import { getBlogPosts } from 'app/blog/utils'
import { ArticleLayout } from 'app/components/article-layout'
import { CustomMDX } from 'app/components/mdx'
import { baseUrl } from 'app/sitemap'

export async function generateStaticParams() {
  const posts = getBlogPosts()

  return posts.map((post) => ({
    slug: post.slug,
  }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = getBlogPosts().find((post) => post.slug === slug)
  if (!post) {
    return
  }

  const {
    title,
    publishedAt: publishedTime,
    summary: description,
    category,
    image,
  } = post.metadata

  const categoryRoomMap: Record<string, string> = {
    Düşünceler: 'article-dusunceler',
    Teknoloji: 'article-teknoloji',
    Mühendislik: 'article-muhendislik',
    İnceleme: 'article-inceleme',
  }
  const ogRoom = categoryRoomMap[category] || 'article-dusunceler'
  const fallbackOg = `${baseUrl}/og?room=${encodeURIComponent(ogRoom)}&kicker=${encodeURIComponent(`YAZILAR · ${category}`)}&title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}`

  const ogImage = image
    ? image.startsWith('http')
      ? image
      : `${baseUrl}${image}`
    : fallbackOg

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
      publishedTime,
      url: `${baseUrl}/blog/${post.slug}`,
      images: [
        {
          url: ogImage,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  }
}

export default async function Blog({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const sortedPosts = getBlogPosts().sort((a, b) =>
    new Date(a.metadata.publishedAt) > new Date(b.metadata.publishedAt) ? -1 : 1
  )
  const index = sortedPosts.findIndex((post) => post.slug === slug)

  if (index === -1) {
    notFound()
  }

  const post = sortedPosts[index]
  const prevPost = sortedPosts[index + 1] ?? null
  const nextPost = sortedPosts[index - 1] ?? null

  return (
    <>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: post.metadata.title,
            datePublished: post.metadata.publishedAt,
            dateModified: post.metadata.publishedAt,
            description: post.metadata.summary,
            image: post.metadata.image
              ? `${baseUrl}${post.metadata.image}`
              : `/og?title=${encodeURIComponent(post.metadata.title)}`,
            url: `${baseUrl}/blog/${post.slug}`,
            author: {
              '@type': 'Person',
              name: 'Berat Akarsu',
            },
          }),
        }}
      />
      <ArticleLayout
        title={post.metadata.title}
        summary={post.metadata.summary}
        publishedAt={post.metadata.publishedAt}
        category={post.metadata.category}
        image={post.metadata.image}
        wordCount={post.wordCount}
        readingMinutes={post.readingMinutes}
        prev={
          prevPost
            ? {
                slug: prevPost.slug,
                title: prevPost.metadata.title,
                summary: prevPost.metadata.summary,
                category: prevPost.metadata.category,
                image: prevPost.metadata.image,
                readingMinutes: prevPost.readingMinutes,
              }
            : null
        }
        next={
          nextPost
            ? {
                slug: nextPost.slug,
                title: nextPost.metadata.title,
                summary: nextPost.metadata.summary,
                category: nextPost.metadata.category,
                image: nextPost.metadata.image,
                readingMinutes: nextPost.readingMinutes,
              }
            : null
        }
      >
        <CustomMDX source={post.content} />
      </ArticleLayout>
    </>
  )
}
