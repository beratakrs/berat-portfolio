'use client'

import { useState } from 'react'
import { PROJECTS, type ProjectItem } from 'app/data/projects'
import type { HeroContent } from 'app/lib/content'
import { BentoGrid } from './BentoGrid'
import { ContactSection } from './ContactSection'
import { Hero } from './Hero'
import { MarqueeRibbon } from './MarqueeRibbon'
import { PrinciplesAndExperience } from './PrinciplesAndExperience'
import { ProjectModal } from './ProjectModal'

export function PortfolioHome({
  hero,
  projects = PROJECTS,
}: {
  hero?: HeroContent
  projects?: ProjectItem[]
}) {
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(
    null
  )
  return (
    <>
      <a
        href="#projeler"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[#F2B705] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#08090B]"
      >
        İçeriğe atla
      </a>
      <main>
        <Hero hero={hero} />
        <MarqueeRibbon />
        <BentoGrid projects={projects} onSelectProject={setSelectedProject} />
        <PrinciplesAndExperience />
      </main>
      <ContactSection />
      <ProjectModal
        projects={projects}
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onSelectProject={setSelectedProject}
      />
    </>
  )
}
