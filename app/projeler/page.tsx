import type { Metadata } from 'next'
import { ProjectsPageClient } from 'app/components/projects-page-client'
import { getProjects } from 'app/lib/content'
import { baseUrl } from 'app/sitemap'

const ogImage = `${baseUrl}/og?room=projects&kicker=PROJELER&title=${encodeURIComponent('Öne Çıkan Projeler')}&subtitle=${encodeURIComponent('Full-stack web platformları, otonom sistemler ve açık kaynak çalışmalarım.')}`

export const metadata: Metadata = {
  title: 'Projeler',
  description:
    'Full-stack web platformları, otonom sistemler ve açık kaynak projelerim.',
  openGraph: {
    title: 'Projeler | Berat Akarsu',
    description:
      'Full-stack web platformları, otonom sistemler ve açık kaynak projelerim.',
    images: [{ url: ogImage, width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    images: [ogImage],
  },
}

export default function ProjectsPage() {
  const projects = getProjects()
  return <ProjectsPageClient projects={projects} />
}
