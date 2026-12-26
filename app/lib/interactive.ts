export interface InteractiveDemo {
  slug: string
  projectId: string
  title: string
  titleEn: string
  kicker: string
  kickerEn: string
  caption: string
  captionEn: string
  embedUrl: string
  room?: string
}

export const INTERACTIVE_DEMOS: InteractiveDemo[] = [
  {
    slug: 'cs-lab',
    projectId: 'algorithm-visualizer',
    title: 'cs-lab — Algoritma & CS Stüdyosu',
    titleEn: 'cs-lab — Algorithm & CS Studio',
    kicker: 'İnteraktif · 11 Modül',
    kickerEn: 'Interactive · 11 Modules',
    caption:
      'Soldaki menüden Algoritmalar, Veri Yapıları, Graf & Ağaç, Bellek & Pointer, Call Stack, IEEE 754, Mantık Kapıları, 4-Bit ALU, Mini CPU, İşletim Sistemleri ve Otomata modülleri arasında geçiş yapabilir; Space ile oynatıp ← → tuşlarıyla adım adım inceleyebilirsiniz.',
    captionEn:
      'Switch between Algorithms, Data Structures, Graphs & Trees, Memory & Pointers, Call Stack, IEEE 754, Logic Gates, 4-Bit ALU, Mini CPU, OS Lab, and Automata from the left sidebar. Press Space to play/pause or ← → to step through.',
    embedUrl: '/demos/cs-lab/index.html',
    room: 'projects',
  },
]

export function getInteractiveDemoByProjectId(
  projectId: string
): InteractiveDemo | undefined {
  return INTERACTIVE_DEMOS.find((demo) => demo.projectId === projectId)
}

export function getInteractiveDemoBySlug(
  slug: string
): InteractiveDemo | undefined {
  return INTERACTIVE_DEMOS.find((demo) => demo.slug === slug)
}
