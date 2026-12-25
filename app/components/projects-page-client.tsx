'use client'

import { useState } from 'react'
import { PROJECTS, type ProjectItem } from 'app/data/projects'
import { BentoGrid } from './BentoGrid'
import { ProjectModal } from './ProjectModal'

export function ProjectsPageClient({
  projects = PROJECTS,
}: {
  projects?: ProjectItem[]
}) {
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(
    null
  )

  return (
    <>
      <BentoGrid projects={projects} onSelectProject={setSelectedProject} />
      <ProjectModal
        projects={projects}
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onSelectProject={setSelectedProject}
      />
    </>
  )
}
