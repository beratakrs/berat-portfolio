import { AboutSection } from 'app/components/AboutSection'
import { ContactSection } from 'app/components/ContactSection'
import { Hero } from 'app/components/Hero'
import { getAboutContent, getHeroContent } from 'app/lib/content'

export default function Page() {
  const hero = getHeroContent()
  const about = getAboutContent()

  return (
    <main>
      <Hero hero={hero} />
      <AboutSection about={about} />
      <ContactSection />
    </main>
  )
}
