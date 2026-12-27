'use client'

import './styles.css'
import { DevTreeCanvas } from 'app/components/devtree/DevTreeCanvas'

export default function DevTreeEmbedPage() {
  return (
    <div className="devtree-root relative h-screen w-screen overflow-hidden bg-[#081215] text-[#F4F4F6]">
      <div
        aria-hidden="true"
        className="devtree-studio-glow pointer-events-none absolute inset-0 z-0"
      />
      <div
        aria-hidden="true"
        className="devtree-vignette pointer-events-none absolute inset-0 z-0"
      />
      <div
        aria-hidden="true"
        className="devtree-grain pointer-events-none absolute inset-0 z-0"
      />
      <main className="relative z-10 h-full w-full overflow-hidden">
        <DevTreeCanvas />
      </main>
    </div>
  )
}
