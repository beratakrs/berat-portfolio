'use client'

import { CheckCircle2, Copy, Loader2, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { UI_COPY } from 'app/lib/i18n'
import { useLanguage } from './language-provider'

type FormStatus = 'idle' | 'submitting' | 'success' | 'error'

export function ContactSection() {
  const [copied, setCopied] = useState(false)
  const [name, setName] = useState('')
  const [senderEmail, setSenderEmail] = useState('')
  const [message, setMessage] = useState('')
  const [botcheck, setBotcheck] = useState(false)
  const [status, setStatus] = useState<FormStatus>('idle')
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (botcheck) return

    const accessKey = process.env.NEXT_PUBLIC_WEB3FORMS_KEY?.trim()
    if (!accessKey) {
      setStatus('error')
      return
    }

    setStatus('submitting')

    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key: accessKey,
          subject: `Portfolyo Mesajı — ${name.trim()}`,
          from_name: name.trim(),
          name: name.trim(),
          email: senderEmail.trim(),
          replyto: senderEmail.trim(),
          message: message.trim(),
          botcheck: '',
        }),
      })

      const data = await response.json()

      if (response.ok && data?.success) {
        setStatus('success')
        setName('')
        setSenderEmail('')
        setMessage('')
      } else {
        setStatus('error')
      }
    } catch {
      setStatus('error')
    }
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
              {UI_COPY[locale].nav.blog} ↗
            </a>
          </div>
        </div>
        <form
          className="rounded-2xl border border-white/[0.1] bg-[#111318] p-6 sm:p-8 lg:col-span-7"
          onSubmit={handleSubmit}
        >
          <input
            type="checkbox"
            name="botcheck"
            checked={botcheck}
            onChange={(event) => setBotcheck(event.target.checked)}
            className="hidden"
            tabIndex={-1}
            autoComplete="off"
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="text-sm text-[#D2D6DF]">
              {t.nameLabel}
              <input
                id="contact-name"
                name="name"
                required
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  if (status !== 'idle') setStatus('idle')
                }}
                placeholder={t.namePlaceholder}
                className="mt-2 h-14 w-full rounded-xl border border-white/[0.1] bg-[#08090B] px-4 text-sm text-[#F4F4F6] outline-none placeholder:text-[#59616d] focus:border-[#F2B705]"
              />
            </label>
            <label className="text-sm text-[#D2D6DF]">
              {t.emailLabel}
              <input
                type="email"
                name="email"
                required
                value={senderEmail}
                onChange={(event) => {
                  setSenderEmail(event.target.value)
                  if (status !== 'idle') setStatus('idle')
                }}
                placeholder={t.emailPlaceholder}
                className="mt-2 h-14 w-full rounded-xl border border-white/[0.1] bg-[#08090B] px-4 text-sm text-[#F4F4F6] outline-none placeholder:text-[#59616d] focus:border-[#F2B705]"
              />
            </label>
          </div>
          <label className="mt-5 block text-sm text-[#D2D6DF]">
            {t.messageLabel}
            <textarea
              name="message"
              required
              rows={5}
              value={message}
              onChange={(event) => {
                setMessage(event.target.value)
                if (status !== 'idle') setStatus('idle')
              }}
              placeholder={t.messagePlaceholder}
              className="mt-2 w-full resize-none rounded-xl border border-white/[0.1] bg-[#08090B] p-4 text-sm leading-relaxed text-[#F4F4F6] outline-none placeholder:text-[#59616d] focus:border-[#F2B705]"
            />
          </label>

          {status === 'success' && (
            <div
              role="status"
              className="mt-5 flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t.successMessage}</span>
            </div>
          )}

          {status === 'error' && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
            >
              {t.errorMessage}
            </div>
          )}

          <div className="mt-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <p className="text-sm text-[#9298A6]">{t.responseNote}</p>
            <button
              type="submit"
              disabled={status === 'submitting'}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#F2B705] px-6 py-3 text-sm font-semibold text-[#08090B] transition-colors hover:bg-[#F7C948] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === 'submitting' ? (
                <>
                  {t.sendingCta}
                  <Loader2 className="h-4 w-4 animate-spin" />
                </>
              ) : (
                <>
                  {t.submitCta}
                  <Send className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
