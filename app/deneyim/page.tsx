import type { Metadata } from 'next'
import { ExperienceSection } from 'app/components/PrinciplesAndExperience'
import { getAboutContent, getExperience } from 'app/lib/content'
import { baseUrl } from 'app/sitemap'

const ogImage = `${baseUrl}/og?room=experience&kicker=DENEY%C4%B0M&title=${encodeURIComponent('Deneyim & Eğitim')}&subtitle=${encodeURIComponent('Eğitim, yazılım geliştirme ve robotik deneyimlerim.')}`

export const metadata: Metadata = {
  title: 'Deneyim',
  description: 'Eğitim, yazılım geliştirme ve robotik deneyimlerim.',
  openGraph: {
    title: 'Deneyim | Berat Akarsu',
    description: 'Eğitim, yazılım geliştirme ve robotik deneyimlerim.',
    images: [{ url: ogImage, width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    images: [ogImage],
  },
}

export default function ExperiencePage() {
  const items = getExperience()
  const about = getAboutContent()

  return <ExperienceSection items={items} cvFile={about.cvFile} />
}
