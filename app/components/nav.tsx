'use client'

import { Menu, X } from 'lucide-react'
import { useState } from 'react'

const navItems = [
  { label: 'Projeler', href: '/#projeler' },
  { label: 'Yaklaşım', href: '/#yaklasim' },
  { label: 'Deneyim', href: '/#deneyim' },
  { label: 'Blog', href: '/blog' },
]

export function Navbar() {
  const [open, setOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#08090B]/90 backdrop-blur-md">
      <div className="mx-auto flex h-[76px] max-w-[1280px] items-center justify-between gap-8 px-5 sm:px-8 lg:px-10">
        <a href="/#ust" className="font-display text-lg font-semibold tracking-tight text-[#F4F4F6] transition-colors hover:text-[#F2B705]">Berat Akarsu</a>
        <nav aria-label="Ana gezinme" className="hidden items-center gap-8 text-sm font-medium text-[#A1A6B2] md:flex">
          {navItems.map((item) => (
            <a key={item.href} href={item.href} className="relative py-1 transition-colors hover:text-[#F4F4F6] after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-[#F2B705] after:transition-transform hover:after:scale-x-100">{item.label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <a href="/#iletisim" className="hidden min-h-11 items-center justify-center rounded-lg bg-[#F2B705] px-5 py-2 text-sm font-semibold text-[#08090B] transition-colors hover:bg-[#F7C948] sm:inline-flex">İletişime Geç</a>
          <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'} className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/[0.1] text-[#F4F4F6] md:hidden">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
      </div>
      {open && (
        <div className="border-t border-white/[0.08] bg-[#0C0E12] px-5 py-5 md:hidden">
          <nav aria-label="Mobil gezinme" className="flex flex-col gap-1">
            {navItems.map((item) => <a key={item.href} href={item.href} onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-lg px-3 text-base font-medium text-[#D2D6DF] hover:bg-white/[0.05] hover:text-white">{item.label}</a>)}
            <a href="/#iletisim" onClick={() => setOpen(false)} className="mt-3 flex min-h-11 items-center justify-center rounded-lg bg-[#F2B705] px-5 py-2.5 text-sm font-semibold text-[#08090B]">İletişime Geç</a>
          </nav>
        </div>
      )}
    </header>
  )
}
