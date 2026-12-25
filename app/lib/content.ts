import fs from 'fs'
import path from 'path'
import {
  HERO_MEDIA,
  PROJECTS,
  type ProjectCategory,
  type ProjectItem,
} from 'app/data/projects'

export interface HeroContent {
  headline: string
  description: string
  image: string
  alt: string
  captionKicker: string
  captionTitle: string
  headlineEn?: string
  descriptionEn?: string
  captionKickerEn?: string
  captionTitleEn?: string
}

const DEFAULT_HERO: HeroContent = {
  headline:
    'Fikirleri çalışan ürünlere, karmaşık sistemleri sade deneyimlere dönüştürüyorum.',
  description:
    'Ege Üniversitesi Bilgisayar Mühendisliği (%100 İngilizce) öğrencisiyim. Full-stack web platformları ve otonom araç yazılımları geliştiriyorum.',
  image: HERO_MEDIA.image,
  alt: HERO_MEDIA.alt,
  captionKicker: HERO_MEDIA.captionKicker,
  captionTitle: HERO_MEDIA.captionTitle,
}

export function getHeroContent(): HeroContent {
  try {
    const filePath = path.join(process.cwd(), 'content', 'hero.json')
    if (!fs.existsSync(filePath)) return DEFAULT_HERO
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
    return {
      headline: raw.headline || DEFAULT_HERO.headline,
      description: raw.description || DEFAULT_HERO.description,
      image: raw.image || DEFAULT_HERO.image,
      alt: raw.alt || DEFAULT_HERO.alt,
      captionKicker: raw.captionKicker || DEFAULT_HERO.captionKicker,
      captionTitle: raw.captionTitle || DEFAULT_HERO.captionTitle,
      headlineEn: raw.headlineEn || undefined,
      descriptionEn: raw.descriptionEn || undefined,
      captionKickerEn: raw.captionKickerEn || undefined,
      captionTitleEn: raw.captionTitleEn || undefined,
    }
  } catch {
    return DEFAULT_HERO
  }
}

export function getProjects(): ProjectItem[] {
  try {
    const dir = path.join(process.cwd(), 'content', 'projects')
    if (!fs.existsSync(dir)) return PROJECTS
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
    if (files.length === 0) return PROJECTS

    const items = files.map((file) => {
      const slug = path.basename(file, '.json')
      const raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'))
      return {
        order: typeof raw.order === 'number' ? raw.order : 99,
        item: {
          id: slug,
          title: raw.title || slug,
          category: (raw.category || 'Web Platformu') as Exclude<
            ProjectCategory,
            'Tümü'
          >,
          year: raw.year || '2026',
          role: raw.role || '',
          summary: raw.summary || '',
          stack: Array.isArray(raw.stack) ? raw.stack : [],
          highlightMetric: raw.highlightMetric || '',
          image: raw.image || undefined,
          imageAlt: raw.imageAlt || raw.title || slug,
          visualType: raw.visualType || 'image',
          bentoSpan:
            raw.bentoSpan || 'md:col-span-3 lg:col-span-4 lg:row-span-1',
          featured: Boolean(raw.featured),
          client: raw.client || '',
          problem: raw.problem || '',
          architecture: raw.architecture || '',
          outcome: raw.outcome || '',
          metrics: Array.isArray(raw.metrics) ? raw.metrics : [],
          repoLabel: raw.repoLabel || '',
          demoSlug: raw.demoSlug || slug,
          url: raw.url || undefined,
        } satisfies ProjectItem,
      }
    })

    return items.sort((a, b) => a.order - b.order).map((entry) => entry.item)
  } catch {
    return PROJECTS
  }
}

export type GoalStatus = 'planned' | 'in_progress' | 'completed'

export type GoalCategory =
  | 'Yazılım'
  | 'Otonom / Robotik'
  | 'Kariyer'
  | 'Kişisel'

export interface GoalItem {
  id: string
  title: string
  titleEn?: string
  order: number
  year: string
  category: GoalCategory
  status: GoalStatus
  summary: string
  summaryEn?: string
  targetMetric?: string
  targetMetricEn?: string
  url?: string
}

export function getGoals(): GoalItem[] {
  try {
    const dir = path.join(process.cwd(), 'content', 'goals')
    if (!fs.existsSync(dir)) return []
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
    if (files.length === 0) return []

    const items: GoalItem[] = files.map((file) => {
      const slug = path.basename(file, '.json')
      const raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'))
      return {
        id: slug,
        title: raw.title || slug,
        titleEn: raw.titleEn || undefined,
        order: typeof raw.order === 'number' ? raw.order : 99,
        year: raw.year || '2027',
        category: (raw.category || 'Yazılım') as GoalCategory,
        status: (raw.status || 'in_progress') as GoalStatus,
        summary: raw.summary || '',
        summaryEn: raw.summaryEn || undefined,
        targetMetric: raw.targetMetric || undefined,
        targetMetricEn: raw.targetMetricEn || undefined,
        url: raw.url || undefined,
      }
    })

    return items.sort((a, b) => a.order - b.order)
  } catch {
    return []
  }
}
