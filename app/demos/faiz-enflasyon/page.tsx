import './styles.css'
import CompoundVsInflationSim from 'app/components/faiz-enflasyon/CompoundVsInflationSim'

export const metadata = {
  title: 'Bileşik Faiz vs. Enflasyon Simülatörü',
  robots: { index: false, follow: false },
}

export default function FaizEnflasyonEmbedPage() {
  return (
    <main className="faiz-enflasyon-root min-h-screen bg-gradient-to-b from-[#F5F3EE] via-[#F2F2EC] to-[#EFF2EE] px-4 py-8 sm:px-6 lg:px-8">
      <CompoundVsInflationSim />
    </main>
  )
}
