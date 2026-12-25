'use client'

import { Copy, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

export function ContactSection() {
  const [copied, setCopied] = useState(false)
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const { locale } = useLanguage()
  const t = UI_COPY[locale].contact
  const email = 'beratakarsu2541@gmail.com'

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(email)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {}
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const subject =
      locale === 'en'
        ? `Portfolio Inquiry — ${name.trim()}`
        : `Portfolyo İletişim — ${name.trim()}`
    const body =
      locale === 'en'
        ? `Name: ${name.trim()}\n\n${message.trim()}`
        : `Ad Soyad: ${name.trim()}\n\n${message.trim()}`
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  }

  return (
    <section
      id="iletisim"
      className="border-t border-white/[0.08] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto grid max-w-[1280px] gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-16 lg:px-10">
        <div className="lg:col-span-5">
          <p className="text-xs font-medium text-[#A1A6B2]">{t.kicker}</p>
          <h2 className="mt-3 max-w-md font-display text-3xl font-semibold tracking-tight text-[#F4F4F6] sm:text-4xl">
            {t.title}
          </h2>
          <p className="mt-5 max-w-md leading-relaxed text-[#A1A6B2]">
            {t.description}
          </p>
          <button
            type="button"
            onClick={copyEmail}
            className="mt-8 inline-flex items-center gap-3 rounded-xl border border-white/[0.12] px-5 py-3 font-mono text-sm text-[#F4F4F6] hover:border-white/[0.25]"
          >
            {email}
            <Copy
              className={`h-4 w-4 ${copied ? 'text-[#F2B705]' : 'text-[#9298A6]'}`}
            />
          </button>
          <div className="mt-10 flex flex-wrap gap-6 text-sm text-[#A1A6B2]">
            <a
              href="https://github.com/beratakrs"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white"
            >
              GitHub ↗
            </a>
            <a
              href="https://linkedin.com/in/berat-akarsu"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white"
            >
              LinkedIn ↗
            </a>
            <a href="/blog" className="hover:text-white">
              Blog ↗
            </a>
          </div>
        </div>
        <form
          className="rounded-2xl border border-white/[0.1] bg-[#111318] p-6 sm:p-8 lg:col-span-7"
          onSubmit={handleSubmit}
        >
          <label className="block text-sm text-[#D2D6DF]">
            {t.nameLabel}
            <input
              id="contact-name"
              name="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t.namePlaceholder}
              className="mt-2 h-14 w-full rounded-xl border border-white/[0.1] bg-[#08090B] px-4 text-sm text-[#F4F4F6] outline-none placeholder:text-[#59616d] focus:border-[#F2B705]"
            />
          </label>
          <label className="mt-5 block text-sm text-[#D2D6DF]">
            {t.messageLabel}
            <textarea
              name="message"
              required
              rows={5}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={t.messagePlaceholder}
              className="mt-2 w-full resize-none rounded-xl border border-white/[0.1] bg-[#08090B] p-4 text-sm leading-relaxed text-[#F4F4F6] outline-none placeholder:text-[#59616d] focus:border-[#F2B705]"
            />
          </label>
          <div className="mt-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <p className="text-sm text-[#9298A6]">{t.responseNote}</p>
            <button
              type="submit"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#F2B705] px-6 py-3 text-sm font-semibold text-[#08090B] hover:bg-[#F7C948]"
            >
              {t.submitCta}
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
