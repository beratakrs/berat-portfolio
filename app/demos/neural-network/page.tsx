'use client'

import './styles.css'
import dynamic from 'next/dynamic'

const NeuralNetworkApp = dynamic(
  () => import('app/components/neural-network/NeuralNetworkApp'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen items-center justify-center bg-[#020203] font-mono text-xs text-[#74d4e4]">
        3D Neural Network yükleniyor...
      </div>
    ),
  }
)

export default function NeuralNetworkEmbedPage() {
  return <NeuralNetworkApp />
}
