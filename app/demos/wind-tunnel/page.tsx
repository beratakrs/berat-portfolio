import WindTunnelSimulator from 'app/components/wind-tunnel/WindTunnelSimulator'

export const metadata = {
  title: 'Otomotiv Rüzgar Tüneli (LBM CFD)',
  robots: { index: false, follow: false },
}

export default function WindTunnelEmbedPage() {
  return (
    <main className="min-h-screen w-full bg-[#09090b] px-3 py-4 sm:px-5 sm:py-5">
      <div className="mx-auto max-w-[1440px]">
        <WindTunnelSimulator />
      </div>
    </main>
  )
}
