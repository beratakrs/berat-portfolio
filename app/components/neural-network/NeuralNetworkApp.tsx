'use client'

import { NeuralCanvas } from 'app/components/neural-network/components/NeuralCanvas'
import { ArchitecturePanel } from 'app/components/neural-network/components/hud/ArchitecturePanel'
import { NeuronInspector } from 'app/components/neural-network/components/hud/NeuronInspector'
import { PlaybackControls } from 'app/components/neural-network/components/hud/PlaybackControls'
import { TopBar } from 'app/components/neural-network/components/hud/TopBar'

export function NeuralNetworkApp() {
  return (
    <main className="neural-net-root relative h-screen w-screen overflow-hidden bg-[#020203] text-[#e4e4e7] select-none">
      {/* Full-viewport 3D Curved Filament Neural Network */}
      <NeuralCanvas />

      {/* Subtle architectural outlined watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-10 left-6 z-10 leading-[0.84] font-light tracking-[-0.04em] uppercase"
      >
        <div className="fui-outline-text text-[clamp(3.5rem,9vw,8.5rem)]">
          NEURAL
        </div>
        <div className="fui-outline-text text-[clamp(3.5rem,9vw,8.5rem)]">
          NETWORK
        </div>
      </div>

      {/* Frameless Editorial FUI Telemetry Overlay */}
      <div className="pointer-events-none fixed inset-0 z-20">
        <TopBar />
        <ArchitecturePanel />
        <NeuronInspector />
        <PlaybackControls />
      </div>
    </main>
  )
}

export default NeuralNetworkApp
