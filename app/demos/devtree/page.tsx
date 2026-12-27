'use client'

import './styles.css'
import { DevTreeCanvas } from 'app/components/devtree/DevTreeCanvas'

export default function DevTreeEmbedPage() {
  return (
    <div className="devtree-root relative h-screen w-screen overflow-hidden bg-[#070B14] text-slate-100">
      <div
        aria-hidden="true"
        className="devtree-studio-glow pointer-events-none absolute inset-0 z-0"
      />
      <main className="relative z-10 h-full w-full overflow-hidden">
        <DevTreeCanvas />
      </main>
    </div>
  )
}
