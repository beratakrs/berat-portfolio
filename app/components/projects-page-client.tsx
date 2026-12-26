'use client'

import { useState } from 'react'
import { PROJECTS, type ProjectItem } from 'app/data/projects'
import type { InteractiveDemo } from 'app/lib/interactive'
import { BentoGrid } from './BentoGrid'
import { InteractiveModal } from './InteractiveModal'
import { ProjectModal } from './ProjectModal'

export function ProjectsPageClient({
  projects = PROJECTS,
}: {
  projects?: ProjectItem[]
}) {
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(
    null
  )
  const [activeDemo, setActiveDemo] = useState<InteractiveDemo | null>(null)

  return (
    <>
      <BentoGrid
        projects={projects}
        onSelectProject={setSelectedProject}
        onOpenDemo={setActiveDemo}
      />
      <ProjectModal
        projects={projects}
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onSelectProject={setSelectedProject}
        onOpenDemo={(demo) => {
          setSelectedProject(null)
          setActiveDemo(demo)
        }}
      />
      <InteractiveModal
        demo={activeDemo}
        onClose={() => setActiveDemo(null)}
      />
    </>
  )
}
