import { getBlogPosts } from 'app/blog/utils'
import { GoalsPageClient } from 'app/components/goals-page-client'
import { getBooks, getGoals } from 'app/lib/content'

export const metadata = {
  title: '2027 Hedeflerim',
  description:
    '2027 yılı ürün, yazılım ve kişisel gelişim hedeflerim ve ilerleme durumları.',
}

export default function GoalsPage() {
  const goals = getGoals()
  const articleCount = getBlogPosts().length
  const books = getBooks()

  return (
    <GoalsPageClient
      goals={goals}
      articleCount={articleCount}
      books={books}
    />
  )
}
