export type ProjectCategory =
  | 'Tümü'
  | 'Web Platformu'
  | 'Veri & Analitik'
  | 'Otonom Sistemler'
  | 'Eğitim'
  | 'Yapay Zeka'

export interface ProjectMetric {
  value: string
  label: string
}

export interface ProjectItem {
  id: string
  title: string
  category: Exclude<ProjectCategory, 'Tümü'>
  year: string
  role: string
  summary: string
  stack: string[]
  highlightMetric: string
  image?: string
  imageAlt?: string
  visualType: 'image' | 'datastream' | 'topography'
  bentoSpan: string
  featured?: boolean
  client: string
  problem: string
  architecture: string
  outcome: string
  metrics: ProjectMetric[]
  repoLabel: string
  demoSlug: string
  url?: string
}

export const HERO_MEDIA = {
  image: '/images/portfolio/hero.jpg',
  alt: 'Karanlık bir çalışma masasında ekran, mekanik klavye ve sıcak amber ışık',
  captionKicker: 'Güncel Odak · 2026',
  captionTitle: 'Full-stack platformlar ve otonom araç yazılımları',
}

export const HERO_METRICS = [
  { value: 'Ege Üni.', label: 'Bilgisayar Mühendisliği · %100 İngilizce' },
  { value: '9 Proje', label: 'Web, 3D WebGL, CFD, optik, finans, veri analitiği ve yapay zekâ' },
  { value: 'Full-stack', label: 'Ürün fikrinden üretim ve SEO optimizasyonuna' },
  { value: 'ROS 2', label: 'Otonom sürüş ve kontrol sistemleriyle pratik deneyim' },
]

export const CATEGORIES: ProjectCategory[] = [
  'Tümü',
  'Web Platformu',
  'Veri & Analitik',
  'Otonom Sistemler',
  'Eğitim',
  'Yapay Zeka',
]

export const PROJECTS: ProjectItem[] = [
  {
    id: 'ototeshis',
    title: 'ototeshis.com.tr',
    category: 'Web Platformu',
    year: '2026',
    role: 'Kurucu Geliştirici',
    summary: 'Araç kronik sorunları kataloğu, karşılaştırma ve topluluk platformu.',
    stack: ['Next.js', 'Supabase', 'Vercel', 'SEO'],
    highlightMetric: 'Canlı platform',
    image: '/images/portfolio/hero.jpg',
    imageAlt: 'Karanlık bir geliştirici çalışma alanı',
    visualType: 'image',
    bentoSpan: 'md:col-span-6 lg:col-span-7 lg:row-span-2',
    featured: true,
    client: 'Bağımsız ürün',
    problem: 'Araç sahipleri kronik sorunları dağınık forumlarda arıyor, model ve motor seçeneklerini karşılaştırmakta zorlanıyordu.',
    architecture: 'Next.js App Router, Supabase veri modeli ve SEO odaklı içerik sayfaları tek bir üretim platformunda birleştirildi.',
    outcome: 'Araç arızalarını keşfetmeyi, karşılaştırmayı ve topluluk katkısıyla doğrulamayı kolaylaştıran ölçeklenebilir bir temel oluşturuldu.',
    metrics: [
      { value: 'Next.js', label: 'Üretim web uygulaması' },
      { value: 'Supabase', label: 'Veri ve topluluk altyapısı' },
      { value: 'SEO', label: 'Organik keşif odaklı yapı' },
    ],
    repoLabel: 'ototeshis.com.tr',
    demoSlug: 'ototeshis',
    url: 'https://ototeshis.com.tr',
  },
  {
    id: 'pid-lidar',
    title: 'PID & 2D LiDAR Simülatörü',
    category: 'Otonom Sistemler',
    year: '2025',
    role: 'Simülasyon Geliştiricisi',
    summary: 'TEKNOFEST Robotaksi hazırlığı için etkileşimli otonom sürüş ve kontrol simülatörü.',
    stack: ['Python', 'Control Theory', 'LiDAR', 'ROS 2'],
    highlightMetric: 'Gerçek zamanlı kontrol',
    visualType: 'datastream',
    bentoSpan: 'md:col-span-3 lg:col-span-5 lg:row-span-1',
    client: 'TEKNOFEST Robotaksi hazırlığı',
    problem: 'Kontrol algoritmalarını fiziksel araç üzerinde test etmek maliyetli ve tekrarlanması zordu.',
    architecture: 'PID kontrol döngüsü, 2D LiDAR algılama katmanı ve ROS 2 mesajlaşması etkileşimli bir simülasyon ortamında birleştirildi.',
    outcome: 'Otonom sürüş davranışlarını güvenli ve tekrarlanabilir biçimde gözlemlemeyi sağlayan bir geliştirme aracı ortaya çıktı.',
    metrics: [
      { value: 'PID', label: 'Kontrol algoritması' },
      { value: '2D', label: 'LiDAR algılama katmanı' },
      { value: 'ROS 2', label: 'Robotik haberleşme' },
    ],
    repoLabel: 'beratakrs/pid-lidar-simulator',
    demoSlug: 'pid-lidar',
  },
  {
    id: 'algorithm-visualizer',
    title: 'Algoritma & CS Görselleştirici',
    category: 'Eğitim',
    year: '2025',
    role: 'Açık Kaynak Geliştirici',
    summary: 'Veri yapılarını ve algoritmaları somutlaştıran açık kaynak araç.',
    stack: ['C', 'Python', 'Education'],
    highlightMetric: 'Açık kaynak',
    image: '/images/portfolio/nokta.jpg',
    imageAlt: 'Karanlık yüzeyde teknik çizim araçları',
    visualType: 'image',
    bentoSpan: 'md:col-span-3 lg:col-span-4 lg:row-span-1',
    client: 'Öğrenci ve geliştirici topluluğu',
    problem: 'Algoritmaların yalnızca kod üzerinden öğrenilmesi, veri yapılarının çalışma mantığını görünmez bırakabiliyordu.',
    architecture: 'C ve Python örnekleri, adım adım görsel durum değişimleri ve eğitim odaklı açıklamalarla bir araya getirildi.',
    outcome: 'Karmaşık algoritma fikirlerini deneyerek öğrenmeye uygun, erişilebilir bir araç seti tasarlandı.',
    metrics: [
      { value: 'C', label: 'Temel algoritma örnekleri' },
      { value: 'Python', label: 'Etkileşimli öğrenme akışı' },
      { value: 'OSS', label: 'Topluluk katkısına açık' },
    ],
    repoLabel: 'github.com/beratakrs',
    demoSlug: 'algorithm-visualizer',
  },
  {
    id: 'jarvis-core',
    title: 'jarvis-core',
    category: 'Yapay Zeka',
    year: '2024',
    role: 'Prototip Geliştiricisi',
    summary: 'Modüler yerel kişisel asistan prototipi.',
    stack: ['Python', 'Gemini API', 'OpenCV'],
    highlightMetric: 'Modüler mimari',
    image: '/images/portfolio/hizolcer.jpg',
    imageAlt: 'Karanlık bir optik lens ve hassas mekanizma',
    visualType: 'image',
    bentoSpan: 'md:col-span-3 lg:col-span-4 lg:row-span-1',
    client: 'Kişisel Ar-Ge',
    problem: 'Kişisel asistan özellikleri tek parça prototiplerde büyüdükçe yeni yetenekleri güvenle eklemek zorlaşıyordu.',
    architecture: 'Yerel Python modülleri, Gemini API entegrasyonu ve OpenCV tabanlı görsel algı bileşenleri ayrıştırıldı.',
    outcome: 'Yeni yeteneklerin bağımsız eklenebildiği, denemeye ve genişletmeye uygun bir asistan çekirdeği oluşturuldu.',
    metrics: [
      { value: 'Python', label: 'Yerel uygulama çekirdeği' },
      { value: 'Gemini', label: 'Dil modeli entegrasyonu' },
      { value: 'OpenCV', label: 'Görsel algı modülü' },
    ],
    repoLabel: 'github.com/beratakrs/jarvis-core',
    demoSlug: 'jarvis-core',
  },
]

export const ENGINEERING_PRINCIPLES = [
  { number: '01.', title: 'Önce çalışan sistem', description: 'Fikri hızlıca doğrulanabilir küçük parçalara ayırır, gerçek kullanıcı ve gerçek veriyle ölçülebilen bir temel kurarım.' },
  { number: '02.', title: 'Sade ama ölçeklenebilir', description: 'Bileşen sınırlarını, veri akışını ve sorumlulukları baştan netleştirerek büyüdükçe kırılmayan sistemler tasarlarım.' },
  { number: '03.', title: 'Öğrenilebilir deneyim', description: 'Teknik olarak güçlü ürünlerin aynı zamanda anlaşılır, erişilebilir ve kullanıcıyı yönlendiren bir arayüze sahip olmasına önem veririm.' },
]

export const EXPERIENCE_TIMELINE = [
  { period: 'Güncel', role: 'Bilgisayar Mühendisliği Öğrencisi', company: 'Ege Üniversitesi · İzmir', summary: 'Kendi ürünlerimi geliştirirken web platformları, veri yapıları ve otonom araç yazılımları üzerine çalışıyorum.' },
  { period: '2025 – Güncel', role: 'Full-stack Geliştirici', company: 'Bağımsız projeler', summary: 'Next.js ve Supabase tabanlı ürünler geliştiriyor, üretim süreçlerinde performans ve SEO konularına odaklanıyorum.' },
  { period: '2024 – Güncel', role: 'Robotik & Yazılım Geliştiricisi', company: 'TEKNOFEST Robotaksi hazırlığı', summary: 'PID kontrolü, 2D LiDAR ve ROS 2 bileşenlerini simülasyon ve otonom sürüş senaryolarında uyguluyorum.' },
]
