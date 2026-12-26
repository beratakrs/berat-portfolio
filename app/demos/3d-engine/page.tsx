'use client'

import './styles.css'
import { SimulatorWorkspace } from 'app/components/engine-3d/components/SimulatorWorkspace'

export default function Engine3DEmbedPage() {
  return (
    <main className="engine-3d-root">
      <SimulatorWorkspace />
    </main>
  )
}
