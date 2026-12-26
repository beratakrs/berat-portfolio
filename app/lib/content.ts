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
  image?: string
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
        image: raw.image || undefined,
        url: raw.url || undefined,
      }
    })

    return items.sort((a, b) => a.order - b.order)
  } catch {
    return []
  }
}

export interface AboutFocusArea {
  title: string
  titleEn?: string
  description: string
  descriptionEn?: string
}

export interface NowItem {
  label: string
  labelEn?: string
  value: string
  valueEn?: string
  href?: string
}

export interface AboutContent {
  kicker: string
  kickerEn?: string
  title: string
  titleEn?: string
  intro: string
  introEn?: string
  body: string
  bodyEn?: string
  focusAreas: AboutFocusArea[]
  cvFile?: string
  nowUpdatedAt?: string
  nowItems: NowItem[]
}

const DEFAULT_ABOUT: AboutContent = {
  kicker: 'Hakkımda',
  kickerEn: 'About Me',
  title: 'Merhaba, ben Berat Akarsu.',
  titleEn: "Hi, I'm Berat Akarsu.",
  intro:
    'Ege Üniversitesi Bilgisayar Mühendisliği (%100 İngilizce) öğrencisiyim. Fikir aşamasından canlı ürüne kadar uçtan uca çalışan web platformları ve gerçek zamanlı otonom araç yazılımları geliştiriyorum.',
  introEn:
    "I'm a Computer Engineering (100% English) student at Ege University. I build end-to-end web platforms from idea to production, as well as real-time autonomous vehicle software.",
  body: 'Yazılım geliştirirken sadece kod yazmaya değil, gerçek bir problemi en sade ve sürdürülebilir mimariyle çözmeye odaklanıyorum. Bir yanda Next.js, Supabase ve SEO odaklı kendi ürünlerimi (ototeshis.com.tr gibi) yayına alırken; diğer yanda TEKNOFEST Robotaksi hazırlıkları kapsamında Python, ROS 2, 2D LiDAR ve kontrol teorisi üzerine çalışıyorum.',
  bodyEn:
    'When building software, I focus not just on writing code, but on solving real problems with clean and sustainable architecture. On one side, I ship my own products like ototeshis.com.tr with Next.js, Supabase, and SEO; on the other, I work on Python, ROS 2, 2D LiDAR, and control theory for TEKNOFEST Robotaxi.',
  focusAreas: [
    {
      title: 'Full-stack Web Platformları',
      titleEn: 'Full-stack Web Platforms',
      description:
        'Next.js, TypeScript, Supabase ve Vercel ile hızlı, SEO uyumlu ve ölçeklenebilir üretim uygulamaları.',
      descriptionEn:
        'Fast, SEO-friendly, scalable production web apps built with Next.js, TypeScript, Supabase, and Vercel.',
    },
    {
      title: 'Otonom Sistemler & Robotik',
      titleEn: 'Autonomous Systems & Robotics',
      description:
        'ROS 2, 2D LiDAR algılama ve PID kontrol döngüleri ile simülasyon ve otonom sürüş yazılımları.',
      descriptionEn:
        'Simulation and autonomous driving software using ROS 2, 2D LiDAR perception, and PID control loops.',
    },
    {
      title: 'Yapay Zeka & Açık Kaynak',
      titleEn: 'AI & Open Source',
      description:
        'Gemini API, OpenCV ve algoritma görselleştirme araçlarıyla öğrenmeyi ve üretkenliği hızlandıran projeler.',
      descriptionEn:
        'Projects accelerating learning and productivity with Gemini API, OpenCV, and algorithm visualization tools.',
    },
  ],
  nowUpdatedAt: 'Aralık 2026',
  nowItems: [
    {
      label: 'Geliştiriyorum',
      labelEn: 'Building',
      value: 'ototeshis.com.tr — aktif 100 kullanıcı hedefi',
      valueEn: 'ototeshis.com.tr — working toward 100 active users',
      href: 'https://ototeshis.com.tr',
    },
    {
      label: 'Çalışıyorum',
      labelEn: 'Working on',
      value: 'TEKNOFEST Robotaksi — ROS 2, PID & 2D LiDAR',
      valueEn: 'TEKNOFEST Robotaxi — ROS 2, PID & 2D LiDAR',
      href: '/projeler',
    },
    {
      label: '2027 Odağı',
      labelEn: '2027 Focus',
      value: '36 makale yazmak ve 36 kitap okumak',
      valueEn: 'Writing 36 articles and reading 36 books',
      href: '/hedefler',
    },
  ],
}

export function getAboutContent(): AboutContent {
  try {
    const filePath = path.join(process.cwd(), 'content', 'about.json')
    if (!fs.existsSync(filePath)) return DEFAULT_ABOUT
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
    return {
      kicker: raw.kicker || DEFAULT_ABOUT.kicker,
      kickerEn: raw.kickerEn || DEFAULT_ABOUT.kickerEn,
      title: raw.title || DEFAULT_ABOUT.title,
      titleEn: raw.titleEn || DEFAULT_ABOUT.titleEn,
      intro: raw.intro || DEFAULT_ABOUT.intro,
      introEn: raw.introEn || DEFAULT_ABOUT.introEn,
      body: raw.body || DEFAULT_ABOUT.body,
      bodyEn: raw.bodyEn || DEFAULT_ABOUT.bodyEn,
      focusAreas:
        Array.isArray(raw.focusAreas) && raw.focusAreas.length > 0
          ? raw.focusAreas
          : DEFAULT_ABOUT.focusAreas,
      cvFile: raw.cvFile || undefined,
      nowUpdatedAt: raw.nowUpdatedAt || DEFAULT_ABOUT.nowUpdatedAt,
      nowItems:
        Array.isArray(raw.nowItems) && raw.nowItems.length > 0
          ? raw.nowItems
          : DEFAULT_ABOUT.nowItems,
    }
  } catch {
    return DEFAULT_ABOUT
  }
}

export interface ExperienceItem {
  id: string
  order: number
  period: string
  periodEn?: string
  role: string
  roleEn?: string
  company: string
  companyEn?: string
  summary: string
  summaryEn?: string
}

export function getExperience(): ExperienceItem[] {
  try {
    const dir = path.join(process.cwd(), 'content', 'experience')
    if (!fs.existsSync(dir)) return []
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
    if (files.length === 0) return []

    const items: ExperienceItem[] = files.map((file) => {
      const slug = path.basename(file, '.json')
      const raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'))
      return {
        id: slug,
        order: typeof raw.order === 'number' ? raw.order : 99,
        period: raw.period || '',
        periodEn: raw.periodEn || undefined,
        role: raw.role || slug,
        roleEn: raw.roleEn || undefined,
        company: raw.company || '',
        companyEn: raw.companyEn || undefined,
        summary: raw.summary || '',
        summaryEn: raw.summaryEn || undefined,
      }
    })

    return items.sort((a, b) => a.order - b.order)
  } catch {
    return []
  }
}

export interface BookItem {
  id: string
  title: string
  author: string
  finishedAt?: string
  rating?: number
  cover?: string
  note?: string
}

export function getBooks(): BookItem[] {
  try {
    const dir = path.join(process.cwd(), 'content', 'books')
    if (!fs.existsSync(dir)) return []
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
    if (files.length === 0) return []

    const items: BookItem[] = files.map((file) => {
      const slug = path.basename(file, '.json')
      const raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'))
      return {
        id: slug,
        title: raw.title || slug,
        author: raw.author || '',
        finishedAt: raw.finishedAt || undefined,
        rating: typeof raw.rating === 'number' ? raw.rating : undefined,
        cover: raw.cover || undefined,
        note: raw.note || undefined,
      }
    })

    return items.sort((a, b) => {
      if (!a.finishedAt && !b.finishedAt) return 0
      if (!a.finishedAt) return 1
      if (!b.finishedAt) return -1
      return new Date(b.finishedAt).getTime() - new Date(a.finishedAt).getTime()
    })
  } catch {
    return []
  }
}
