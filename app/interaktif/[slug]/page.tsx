import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { InteractivePageClient } from 'app/components/interactive-page-client'
import {
  getInteractiveDemoBySlug,
  INTERACTIVE_DEMOS,
} from 'app/lib/interactive'
import { baseUrl } from 'app/sitemap'

export async function generateStaticParams() {
  return INTERACTIVE_DEMOS.map((demo) => ({ slug: demo.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const demo = getInteractiveDemoBySlug(slug)
  if (!demo) return {}

  const ogImage = `${baseUrl}/og?room=projects&kicker=${encodeURIComponent(demo.kicker)}&title=${encodeURIComponent(demo.title)}&subtitle=${encodeURIComponent(demo.caption)}`

  return {
    title: demo.title,
    description: demo.caption,
    openGraph: {
      title: `${demo.title} | Berat Akarsu`,
      description: demo.caption,
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      images: [ogImage],
    },
  }
}

export default async function InteractiveDemoPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const demo = getInteractiveDemoBySlug(slug)
  if (!demo) notFound()

  return <InteractivePageClient demo={demo} />
}
