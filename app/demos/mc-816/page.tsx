'use client'

import dynamic from 'next/dynamic'

const Mc816App = dynamic(() => import('app/components/mc816/App'), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#0d1117] font-mono text-xs text-[#8b949e]">
      MC-816 Sanal Bilgisayar yükleniyor...
    </div>
  ),
})

export default function Mc816EmbedPage() {
  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0d1117] text-[#e6edf3] antialiased select-none">
      <Mc816App />
    </div>
  )
}
