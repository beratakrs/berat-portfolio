import { ProjectsPageClient } from 'app/components/projects-page-client'
import { getProjects } from 'app/lib/content'

export const metadata = {
  title: 'Projeler',
  description: 'Full-stack web platformları, otonom sistemler ve açık kaynak projelerim.',
}

export default function ProjectsPage() {
  const projects = getProjects()
  return <ProjectsPageClient projects={projects} />
}
