import fs from 'fs'
import path from 'path'

export type ArticleCategory =
  | 'Düşünceler'
  | 'Teknoloji'
  | 'Mühendislik'
  | 'İnceleme'

export const ARTICLE_CATEGORIES: ArticleCategory[] = [
  'Düşünceler',
  'Teknoloji',
  'Mühendislik',
  'İnceleme',
]

type Metadata = {
  title: string
  publishedAt: string
  summary: string
  category?: ArticleCategory
  image?: string
}

function parseFrontmatter(fileContent: string) {
  const normalized = fileContent.replace(/\r\n/g, '\n')
  const frontmatterRegex = /^---\s*\n([\s\S]*?)\n---/
  const match = frontmatterRegex.exec(normalized)
  const frontMatterBlock = match ? match[1] : ''
  const content = normalized.replace(frontmatterRegex, '').trim()
  const lines = frontMatterBlock.split('\n')
  const metadata: Record<string, string> = {}

  let currentKey: string | null = null

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue

    // Indented continuation line (YAML multiline string from Keystatic)
    if (/^\s+/.test(rawLine) && currentKey) {
      const prev = metadata[currentKey] ?? ''
      metadata[currentKey] = prev
        ? `${prev} ${rawLine.trim()}`
        : rawLine.trim()
      continue
    }

    const colonIndex = rawLine.indexOf(':')
    if (colonIndex === -1) continue

    const key = rawLine.slice(0, colonIndex).trim()
    let value = rawLine.slice(colonIndex + 1).trim()

    if (value === '>' || value === '|-' || value === '|' || value === '>-') {
      currentKey = key
      metadata[key] = ''
      continue
    }

    value = value.replace(/^['"](.*)['"]$/, '$1')
    metadata[key] = value
    currentKey = key
  }

  return { metadata: metadata as unknown as Metadata, content }
}

function getMDXFiles(dir: string) {
  if (!fs.existsSync(dir)) {
    return []
  }
  return fs.readdirSync(dir).filter((file) => path.extname(file) === '.mdx')
}

function readMDXFile(filePath: string) {
  const rawContent = fs.readFileSync(filePath, 'utf-8')
  return parseFrontmatter(rawContent)
}

function countWords(text: string) {
  const plain = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]/g, ' ')
    .trim()
  if (!plain) return 0
  return plain.split(/\s+/).filter(Boolean).length
}

function getMDXData(dir: string) {
  const mdxFiles = getMDXFiles(dir)
  return mdxFiles.map((file) => {
    const { metadata, content } = readMDXFile(path.join(dir, file))
    const slug = path.basename(file, path.extname(file))
    const wordCount = countWords(content)
    const readingMinutes = Math.max(1, Math.round(wordCount / 200))

    return {
      metadata: {
        ...metadata,
        category: metadata.category || ('Düşünceler' as ArticleCategory),
      },
      slug,
      content,
      wordCount,
      readingMinutes,
    }
  })
}

export function getBlogPosts() {
  return getMDXData(path.join(process.cwd(), 'app', 'blog', 'posts'))
}

export function formatDate(date: string, includeRelative = false) {
  const currentDate = new Date()
  if (!date.includes('T')) {
    date = `${date}T00:00:00`
  }
  const targetDate = new Date(date)

  const yearsAgo = currentDate.getFullYear() - targetDate.getFullYear()
  const monthsAgo = currentDate.getMonth() - targetDate.getMonth()
  const daysAgo = currentDate.getDate() - targetDate.getDate()

  let formattedDate = ''

  if (yearsAgo > 0) {
    formattedDate = `${yearsAgo} yıl önce`
  } else if (monthsAgo > 0) {
    formattedDate = `${monthsAgo} ay önce`
  } else if (daysAgo > 0) {
    formattedDate = `${daysAgo} gün önce`
  } else {
    formattedDate = 'Bugün'
  }

  const fullDate = targetDate.toLocaleString('tr-TR', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  if (!includeRelative) {
    return fullDate
  }

  return `${fullDate} (${formattedDate})`
}
