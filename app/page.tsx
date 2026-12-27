import { AboutSection } from 'app/components/AboutSection'
import { ContactSection } from 'app/components/ContactSection'
import { Hero } from 'app/components/Hero'
import { HomeDevTreeLanguages } from 'app/components/HomeDevTreeLanguages'
import { HomeLiveLabs } from 'app/components/HomeLiveLabs'
import { getAboutContent, getHeroContent } from 'app/lib/content'

export default function Page() {
  const hero = getHeroContent()
  const about = getAboutContent()

  return (
    <main>
      <Hero hero={hero} />
      <HomeLiveLabs />
      <AboutSection about={about} />
      <HomeDevTreeLanguages />
      <ContactSection />
    </main>
  )
}
