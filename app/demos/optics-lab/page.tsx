import OpticsLab from 'app/components/optics-lab/OpticsLab'

export const metadata = {
  title: 'Optik & Işık Kırılması Laboratuvarı',
  robots: { index: false, follow: false },
}

export default function OpticsLabEmbedPage() {
  return (
    <main className="flex min-h-screen w-full flex-col bg-[#09090b] p-2 sm:p-4">
      <div className="flex w-full flex-1 flex-col">
        <OpticsLab className="min-h-[calc(100vh-2rem)] flex-1" />
      </div>
    </main>
  )
}
