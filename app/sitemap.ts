import type { MetadataRoute } from 'next'
import { getBlogPosts } from 'app/blog/utils'
import { INTERACTIVE_DEMOS } from 'app/lib/interactive'

export const baseUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.URL ||
  'https://beratakarsu.netlify.app'
).replace(/\/$/, '')

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const today = new Date().toISOString().split('T')[0]

  const blogs: MetadataRoute.Sitemap = getBlogPosts().map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: post.metadata.publishedAt || today,
    changeFrequency: 'monthly',
    priority: 0.8,
  }))

  const staticRoutes: {
    path: string
    priority: number
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']
  }[] = [
    { path: '', priority: 1.0, changeFrequency: 'weekly' },
    { path: '/projeler', priority: 0.9, changeFrequency: 'monthly' },
    { path: '/deneyim', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/hedefler', priority: 0.85, changeFrequency: 'weekly' },
    { path: '/blog', priority: 0.9, changeFrequency: 'weekly' },
  ]

  const routes: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified: today,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }))

  const interactiveRoutes: MetadataRoute.Sitemap = INTERACTIVE_DEMOS.map(
    (demo) => ({
      url: `${baseUrl}/interaktif/${demo.slug}`,
      lastModified: today,
      changeFrequency: 'monthly',
      priority: 0.85,
    })
  )

  return [...routes, ...interactiveRoutes, ...blogs]
}
