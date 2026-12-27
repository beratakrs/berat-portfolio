'use client'

import { ArrowUpRight } from 'lucide-react'
import { useLanguage } from './language-provider'

export interface CodingProfile {
  id: 'github' | 'linkedin' | 'leetcode' | 'codewars' | 'hackerrank'
  name: string
  handle: string
  href: string
  subtitleTr: string
  subtitleEn: string
  accent: string
}

export const SOCIAL_PROFILES: CodingProfile[] = [
  {
    id: 'github',
    name: 'GitHub',
    handle: '@beratakrs',
    href: 'https://github.com/beratakrs',
    subtitleTr: 'Açık Kaynak & Projeler',
    subtitleEn: 'Open Source & Repositories',
    accent: '#F4F4F6',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    handle: 'berat-akarsu',
    href: 'https://www.linkedin.com/in/berat-akarsu-02b9bb223',
    subtitleTr: 'Profesyonel Ağ & Özgeçmiş',
    subtitleEn: 'Professional Network & Bio',
    accent: '#0A66C2',
  },
]

export const CODING_PROFILES: CodingProfile[] = [
  {
    id: 'leetcode',
    name: 'LeetCode',
    handle: '@lioberat',
    href: 'https://leetcode.com/u/lioberat/',
    subtitleTr: 'Algoritma & Veri Yapıları',
    subtitleEn: 'Algorithms & Data Structures',
    accent: '#FFA116',
  },
  {
    id: 'codewars',
    name: 'Codewars',
    handle: '@lioberat',
    href: 'https://www.codewars.com/users/lioberat',
    subtitleTr: 'Kata & Dil Pratiği',
    subtitleEn: 'Kata & Language Practice',
    accent: '#F05656',
  },
  {
    id: 'hackerrank',
    name: 'HackerRank',
    handle: '@beratakarsu2541',
    href: 'https://www.hackerrank.com/profile/beratakarsu2541',
    subtitleTr: 'Problem Çözme & SQL',
    subtitleEn: 'Problem Solving & SQL',
    accent: '#2EC866',
  },
]

function PlatformMark({ id }: { id: CodingProfile['id'] }) {
  switch (id) {
    case 'github':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path
            fill="#F4F4F6"
            fillRule="evenodd"
            clipRule="evenodd"
            d="M12 2C6.48 2 2 6.58 2 12.26c0 4.54 2.87 8.39 6.84 9.75.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.36 9.36 0 0 1 12 6.84c.85 0 1.7.12 2.5.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.27 10.27 0 0 0 22 12.26C22 6.58 17.52 2 12 2Z"
          />
        </svg>
      )
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <rect
            x="2.5"
            y="2.5"
            width="19"
            height="19"
            rx="4"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.8"
          />
          <circle cx="8" cy="8.2" r="1.2" fill="#38BDF8" />
          <path
            d="M8 11v5.2M12 16.2V11m0 1.8c.5-1.1 1.5-1.8 2.6-1.8 1.5 0 2.4 1 2.4 2.7v2.5"
            fill="none"
            stroke="#F4F4F6"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'leetcode':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path
            d="M15.4 4.2 8.2 11.4a3 3 0 0 0 0 4.2l3.2 3.2a3 3 0 0 0 4.2 0l2.1-2.1"
            fill="none"
            stroke="#FFA116"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M11.6 13.5h6.8"
            fill="none"
            stroke="#E5E7EB"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      )
    case 'codewars':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path
            d="M12 3.5c-4.7 0-8.5 3.8-8.5 8.5 0 3.3 1.9 6.2 4.7 7.6 1.5-2.2 1.2-4.8-.6-6.6 2.1.2 3.9-.8 4.4-2.8.5 2 2.3 3 4.4 2.8-1.8 1.8-2.1 4.4-.6 6.6 2.8-1.4 4.7-4.3 4.7-7.6 0-4.7-3.8-8.5-8.5-8.5Z"
            fill="none"
            stroke="#F05656"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12.5" r="1.7" fill="#F05656" />
        </svg>
      )
    case 'hackerrank':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path
            d="M12 2.5 20 7.1v9.8l-8 4.6-8-4.6V7.1L12 2.5Z"
            fill="none"
            stroke="#2EC866"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 8.2v7.6M14.5 8.2v7.6M9.5 12h5"
            fill="none"
            stroke="#F4F4F6"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      )
  }
}

export function CodingProfilesStrip({
  className = '',
  includeSocials = false,
}: {
  className?: string
  includeSocials?: boolean
}) {
  const { locale } = useLanguage()
  const profiles = includeSocials
    ? [...SOCIAL_PROFILES, ...CODING_PROFILES]
    : CODING_PROFILES

  return (
    <div className={`border-t border-white/[0.08] pt-7 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-[#A1A6B2]">
          {includeSocials
            ? locale === 'en'
              ? 'Profiles & Coding References'
              : 'Profiller & Kodlama Referansları'
            : locale === 'en'
              ? 'Coding & Algorithm Profiles'
              : 'Kodlama & Algoritma Profilleri'}
        </p>
        <p className="font-mono text-[11px] text-[#7A7F8C]">
          {locale === 'en'
            ? 'Public engineering references'
            : 'Açık teknik referanslar'}
        </p>
      </div>

      <div
        className={`mt-4 grid grid-cols-1 gap-3 ${
          includeSocials ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-3'
        }`}
      >
        {profiles.map((profile) => (
          <a
            key={profile.id}
            href={profile.href}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.025] px-4 py-3.5 transition-all duration-200 hover:border-[#e0ad27]/45 hover:bg-white/[0.045]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.09] bg-black/30 transition-colors group-hover:border-white/20">
                <PlatformMark id={profile.id} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#F4F4F6] transition-colors group-hover:text-[#F2C13D]">
                    {profile.name}
                  </span>
                  <span className="truncate font-mono text-[11px] text-[#7A7F8C]">
                    {profile.handle}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-[#9AA0AC]">
                  {locale === 'en' ? profile.subtitleEn : profile.subtitleTr}
                </p>
              </div>
            </div>

            <ArrowUpRight className="h-4 w-4 shrink-0 text-[#6F7582] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#e0ad27]" />
          </a>
        ))}
      </div>
    </div>
  )
}
