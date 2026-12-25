import { getBlogPosts } from 'app/blog/utils'
import { BlogPosts } from 'app/components/posts'
import { PortfolioHome } from 'app/components/portfolio-home'
import { getHeroContent, getProjects } from 'app/lib/content'

export default function Page() {
  const hero = getHeroContent()
  const projects = getProjects()
  const posts = getBlogPosts()

  return (
    <div>
      <PortfolioHome hero={hero} projects={projects} />
      {posts.length > 0 && (
        <section className="mx-auto max-w-[1280px] px-5 py-20 sm:px-8 lg:px-10">
          <div className="mb-6 flex items-center justify-between border-b border-white/[0.08] pb-5">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F6]">
              Son Yazılar
            </h2>
            <span className="font-mono text-xs text-[#9298A6]">mdx / blog</span>
          </div>
          <BlogPosts />
        </section>
      )}
    </div>
  )
}
