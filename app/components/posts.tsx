import Link from 'next/link'
import { formatDate, getBlogPosts } from 'app/blog/utils'

export function BlogPosts() {
  let allBlogs = getBlogPosts()

  return (
    <div className="flex flex-col space-y-2">
      {allBlogs
        .sort((a, b) => {
          if (
            new Date(a.metadata.publishedAt) > new Date(b.metadata.publishedAt)
          ) {
            return -1
          }
          return 1
        })
        .map((post) => (
          <Link
            key={post.slug}
            className="group flex flex-col gap-1 rounded-xl border border-white/[0.08] bg-[#111318] px-5 py-4 transition-colors hover:border-white/[0.2] sm:flex-row sm:items-baseline sm:gap-4"
            href={`/blog/${post.slug}`}
          >
            <p className="w-[130px] shrink-0 font-mono text-xs tabular-nums text-[#F2B705]">
              {formatDate(post.metadata.publishedAt, false)}
            </p>
            <p className="text-sm tracking-tight text-[#D2D6DF] transition-colors group-hover:text-white sm:text-base">
              {post.metadata.title}
            </p>
          </Link>
        ))}
    </div>
  )
}
