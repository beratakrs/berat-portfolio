import { ExperienceSection } from 'app/components/PrinciplesAndExperience'
import { getAboutContent, getExperience } from 'app/lib/content'

export const metadata = {
  title: 'Deneyim',
  description: 'Eğitim, yazılım geliştirme ve robotik deneyimlerim.',
}

export default function ExperiencePage() {
  const items = getExperience()
  const about = getAboutContent()

  return <ExperienceSection items={items} cvFile={about.cvFile} />
}
