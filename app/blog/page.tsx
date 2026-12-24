import { BlogPosts } from 'app/components/posts'

export const metadata = {
  title: 'Blog',
  description: 'Read my blog.',
}

export default function Page() {
  return (
    <section className="mx-auto max-w-3xl px-5 py-20 sm:px-8">
      <p className="text-xs font-medium text-[#F2B705]">Yazılar · MDX</p>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[#F4F4F6]">Blog</h1>
      <p className="mt-4 mb-10 max-w-xl leading-relaxed text-[#A1A6B2]">Web geliştirme, mimari ve öğrendiklerim üzerine notlar.</p>
      <BlogPosts />
    </section>
  )
}
