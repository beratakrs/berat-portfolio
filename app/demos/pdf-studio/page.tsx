'use client'

import './styles.css'
import dynamic from 'next/dynamic'

const PdfStudioApp = dynamic(
  () => import('app/components/pdf-studio/App').then((mod) => mod.App),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#0D0D0F] font-mono text-xs text-[#A1A1AA]">
        PDF Aracı yükleniyor...
      </div>
    ),
  }
)

export default function PdfStudioEmbedPage() {
  return (
    <div className="pdf-studio-root min-h-screen w-full bg-[#0D0D0F] text-[#F4F4F5] antialiased selection:bg-[#3B82F6]/30 selection:text-[#F4F4F5]">
      <PdfStudioApp />
    </div>
  )
}
