'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useLanguage } from './components/language-provider'

export default function NotFound() {
  const { locale } = useLanguage()
  const isEn = locale === 'en'

  return (
    <section className="mx-auto flex min-h-[68vh] max-w-[720px] flex-col justify-center px-5 py-20 sm:px-8">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#e0ad27]">
        404 · {isEn ? 'Page Not Found' : 'Sayfa Bulunamadı'}
      </p>
      <h1 className="mt-4 font-editorial text-4xl font-bold leading-tight tracking-[-0.025em] text-[#F4F2EE] sm:text-5xl">
        {isEn
          ? 'This page has moved or does not exist.'
          : 'Aradığın sayfa burada değil.'}
      </h1>
      <p className="mt-4 max-w-lg font-reading text-base leading-[1.8] text-[#B8B5AE]">
        {isEn
          ? 'The link may be outdated or mistyped. You can head back to the home page, explore interactive projects, or browse articles.'
          : 'Bağlantı değişmiş ya da yanlış yazılmış olabilir. Ana sayfaya dönebilir, interaktif projelere göz atabilir veya yazıları inceleyebilirsin.'}
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-[#e0ad27] px-5 py-2.5 text-sm font-semibold text-[#0d0c0a] transition-colors hover:bg-[#f2c13d]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{isEn ? 'Back to Home' : 'Ana Sayfaya Dön'}</span>
        </Link>
        <Link
          href="/projeler"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] px-4 py-2.5 text-sm font-medium text-[#D2D6DF] transition-colors hover:border-[#e0ad27]/60 hover:text-[#F2C13D]"
        >
          <span>{isEn ? 'Projects' : 'Projeler'}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] px-4 py-2.5 text-sm font-medium text-[#D2D6DF] transition-colors hover:border-[#e0ad27]/60 hover:text-[#F2C13D]"
        >
          <span>{isEn ? 'Writing' : 'Yazılar'}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  )
}
