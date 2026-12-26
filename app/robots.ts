import type { MetadataRoute } from 'next'
import { baseUrl } from 'app/sitemap'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/keystatic', '/keystatic/', '/api/keystatic'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
