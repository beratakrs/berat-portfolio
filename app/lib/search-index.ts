import { getBlogPosts } from 'app/blog/utils'
import { getBooks, getGoals, getProjects } from 'app/lib/content'

export type SearchItemType = 'article' | 'project' | 'goal' | 'book'

export interface SearchItem {
  id: string
  type: SearchItemType
  title: string
  subtitle?: string
  href: string
  meta?: string
  keywords?: string
}

export function getSearchIndex(): SearchItem[] {
  const items: SearchItem[] = []

  try {
    const posts = getBlogPosts().sort((a, b) =>
      new Date(a.metadata.publishedAt) > new Date(b.metadata.publishedAt)
        ? -1
        : 1
    )
    for (const post of posts) {
      items.push({
        id: `article-${post.slug}`,
        type: 'article',
        title: post.metadata.title,
        subtitle: post.metadata.summary,
        href: `/blog/${post.slug}`,
        meta: post.metadata.category,
        keywords: `${post.metadata.category} ${post.metadata.publishedAt}`,
      })
    }
  } catch {
    // Ignore read errors during partial builds
  }

  try {
    const projects = getProjects()
    for (const project of projects) {
      items.push({
        id: `project-${project.id}`,
        type: 'project',
        title: project.title,
        subtitle: project.summary,
        href: '/projeler',
        meta: project.category,
        keywords: `${project.role} ${project.stack.join(' ')}`,
      })
    }
  } catch {
    // Ignore read errors
  }

  try {
    const goals = getGoals()
    for (const goal of goals) {
      items.push({
        id: `goal-${goal.id}`,
        type: 'goal',
        title: goal.title,
        subtitle: goal.summary,
        href: '/hedefler',
        meta: goal.category,
        keywords: `${goal.category} ${goal.status} 2027`,
      })
    }
  } catch {
    // Ignore read errors
  }

  try {
    const books = getBooks()
    for (const book of books) {
      items.push({
        id: `book-${book.id}`,
        type: 'book',
        title: book.title,
        subtitle: book.note || book.author,
        href: '/hedefler',
        meta: book.author,
        keywords: `${book.author} kitap book`,
      })
    }
  } catch {
    // Ignore read errors
  }

  return items
}
