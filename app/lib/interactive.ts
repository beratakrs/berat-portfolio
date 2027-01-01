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
    slug: 'neural-network',
    projectId: 'neural-network',
    title: '3D Yapay Sinir Ağı Görselleştirici',
    titleEn: '3D Neural Network Visualizer',
    kicker: 'İnteraktif · Three.js GLSL · Canlı Backprop',
    kickerEn: 'Interactive · Three.js GLSL · Live Backprop',
    caption:
      '3D sahneyi döndürüp yakınlaştırın; XOR, Spiral, Daireler veya çizim pad’i veri setlerini seçip katman mimarisini, aktivasyon fonksiyonunu ve öğrenme hızını değiştirin. İleri/geri yayılım darbelerini, canlı karar sınırını, loss grafiğini ve herhangi bir nöronun ağırlıklarını gerçek zamanlı inceleyin.',
    captionEn:
      'Orbit and zoom the 3D filament network; pick XOR, Spiral, Circles, or the drawing pad dataset and tune layer architecture, activation functions, and learning rate. Watch forward/backward pulses, live decision boundaries, loss curves, and per-neuron weights in real time.',
    embedUrl: '/demos/neural-network',
    room: 'projects',
  },
  {
    slug: 'pdf-studio',
    projectId: 'pdf-studio',
    title: 'PDF Aracı — Yerel PDF Oluşturucu & Birleştirici',
    titleEn: 'PDF Studio — Local PDF Builder & Merger',
    kicker: 'İnteraktif · %100 Tarayıcıda · Sıfır Sunucu',
    kickerEn: 'Interactive · 100% Client-Side · Zero Upload',
    caption:
      'PDF, JPG, PNG, WebP veya iPhone HEIC dosyalarınızı sürükleyip bırakın; sayfaları yeniden sıralayın, kırpın, döndürün, belge tarayıcı filtresi ve sıkıştırma uygulayıp sayfa numarası ekleyin. Hiçbir dosyanız sunucuya gönderilmez — tüm işlem tarayıcınızda yapılır.',
    captionEn:
      'Drop PDF, JPG, PNG, WebP, or iPhone HEIC files to reorder pages with drag-and-drop, crop, rotate, apply document scan filters, compress, and add page numbers. Zero uploads — everything runs 100% locally in your browser.',
    embedUrl: '/demos/pdf-studio',
    room: 'projects',
  },
  {
    slug: 'mc-816',
    projectId: 'mc-816',
    title: 'MC-816 — İnteraktif Mini Bilgisayar Simülatörü',
    titleEn: 'MC-816 — Interactive Micro-Computer Simulator',
    kicker: 'İnteraktif · 8-Bit CPU · Assembly & Micro-OS',
    kickerEn: 'Interactive · 8-Bit CPU · Assembly & Micro-OS',
    caption:
      'Anakart üzerindeki CPU, RAM, ROM, L1 Cache, MMU, DMA ve GPU bloklarına tıklayıp inceleyin; sağ panelden kendi Assembly kodunuzu yazıp Ctrl+Enter ile derleyin veya BIOS’tan Micro-OS’i boot edip harici monitörde GPU/GUI masaüstünü ve Snake oyununu çalıştırın.',
    captionEn:
      'Inspect CPU, RAM, ROM, L1 Cache, MMU, DMA, and GPU blocks live on the motherboard; write and assemble your own Assembly code with Ctrl+Enter, or boot Micro-OS from BIOS to launch the external GPU monitor, GUI desktop, and Snake.',
    embedUrl: '/demos/mc-816',
    room: 'projects',
  },
  {
    slug: 'devtree',
    projectId: 'devtree',
    title: 'DevTree — Beyond Vibecoding',
    titleEn: 'DevTree — Beyond Vibecoding',
    kicker: 'İnteraktif · React Flow · 2D Kavram Haritası',
    kickerEn: 'Interactive · React Flow · 2D Concept Tree',
    caption:
      '8 ana yazılım mühendisliği dalını yatay olarak açıp kapatın; üst bardan kavram arayın (RLS, Docker, Big O...) veya kategori filtresi uygulayın. Herhangi bir düğüme tıklayarak kavram özetini, Vibecoding uyarısını ve pratik örnekleri sağ panelden inceleyebilirsiniz.',
    captionEn:
      'Expand and collapse 8 core software engineering branches horizontally; search concepts (RLS, Docker, Big O...) or filter by domain from the top bar. Click any node to read its summary, Vibecoding warning, and practical engineering context in the side drawer.',
    embedUrl: '/demos/devtree',
    room: 'projects',
  },
  {
    slug: '3d-engine',
    projectId: '3d-engine',
    title: '3D İçten Yanmalı Motor & Dyno Simülatörü',
    titleEn: '3D Internal Combustion Engine & Dyno Simulator',
    kicker: 'İnteraktif · Three.js WebGL · 5 Motor Mimarisi',
    kickerEn: 'Interactive · Three.js WebGL · 5 Engine Layouts',
    caption:
      'I3, I4, I6, V6 ve V8 motor düzenleri arasında geçiş yapın; atmosferik/turbo, benzin/dizel, kesit görünüm ve ağır çekim (0.05x) modlarını deneyin. Parçalara tıklayarak teknik detaylarını inceleyebilir, gaz/vites kontrolleriyle canlı dyno ve motor sesini test edebilirsiniz.',
    captionEn:
      'Switch between I3, I4, I6, V6, and V8 layouts; toggle NA/turbo, gasoline/diesel, cutaway view, and 0.05x slow motion. Click 3D parts to inspect them and drive throttle/gears to hear procedural engine audio and watch live dyno curves.',
    embedUrl: '/demos/3d-engine',
    room: 'projects',
  },
  {
    slug: 'faiz-enflasyon',
    projectId: 'faiz-enflasyon',
    title: 'Bileşik Faiz vs. Enflasyon Simülatörü',
    titleEn: 'Compound Interest vs. Inflation Simulator',
    kicker: 'İnteraktif · Finansal Modelleme',
    kickerEn: 'Interactive · Financial Modeling',
    caption:
      'Hazır senaryoları (Yastık Altı, Kafa Kafaya, Enflasyonu Yenen, Sakin Ekonomi) deneyin ya da faiz, enflasyon ve vade kaydırıcılarını değiştirerek nominal bakiye ile gerçek alım gücü arasındaki farkı ürün sepeti üzerinden inceleyin.',
    captionEn:
      'Explore preset economic scenarios or adjust interest rate, inflation, and horizon sliders to compare nominal balance growth against real purchasing power through a tangible everyday basket.',
    embedUrl: '/demos/faiz-enflasyon',
    room: 'projects',
  },
  {
    slug: 'optics-lab',
    projectId: 'optics-lab',
    title: 'Optik & Işık Kırılması Laboratuvarı',
    titleEn: 'Geometric Optics & Refraction Lab',
    kicker: 'İnteraktif · 2D Ray Tracing',
    kickerEn: 'Interactive · 2D Ray Tracing',
    caption:
      'Prizma Gökkuşağı ve hazır sahneler arasında geçiş yapın; ışık kaynaklarını, prizmaları, aynaları ve mercekleri sürükleyip döndürün. Kırılma indisini (IOR) değiştirerek Snell Yasası, Cauchy spektrum ayrışması ve Tam İç Yansıma (TIR) etkisini canlı izleyin.',
    captionEn:
      'Switch between Prism Rainbow and preset scenes; drag and rotate light sources, prisms, mirrors, and lenses. Adjust refractive index (IOR) to observe Snell’s Law, Cauchy dispersion, and Total Internal Reflection (TIR) live.',
    embedUrl: '/demos/optics-lab',
    room: 'projects',
  },
  {
    slug: 'wind-tunnel',
    projectId: 'wind-tunnel',
    title: 'Otomotiv Rüzgar Tüneli — 2D LBM CFD',
    titleEn: 'Automotive Wind Tunnel — 2D LBM CFD',
    kicker: 'İnteraktif · Lattice Boltzmann · 60 FPS',
    kickerEn: 'Interactive · Lattice Boltzmann · 60 FPS',
    caption:
      'Sedan, F1, SUV veya Damla silüetlerinden birini seçin; spoiler, splitter veya airfoil parçalarını aracın üstüne sürükleyip hücum açısını değiştirin. Duman, hız, girdap ve basınç modlarında canlı Cd, Cl ve Downforce (kg) değişimini gözlemleyin.',
    captionEn:
      'Pick Sedan, F1, SUV, or Teardrop silhouettes; drag modular spoiler, splitter, or airfoil parts onto the vehicle and adjust angle of attack. Observe live Cd, Cl, and Downforce (kg) across smoke, velocity, vorticity, and pressure modes.',
    embedUrl: '/demos/wind-tunnel',
    room: 'projects',
  },
  {
    slug: 'run-lab',
    projectId: 'run-lab',
    title: 'run-lab — Koşu & Performans Laboratuvarı',
    titleEn: 'run-lab — Running & Performance Lab',
    kicker: 'İnteraktif · Sentetik Demo + Yerel GPX',
    kickerEn: 'Interactive · Synthetic Demo + Local GPX',
    caption:
      'Örnek sentetik koşular üzerinden GPS parkur haritasını, kilometre splitlerini, Zone 1–5 nabız dağılımını, kardiyak kaymayı, A vs B karşılaştırmayı ve 24 km ACWR yol haritasını inceleyebilir; isterseniz "+ GPX/FIT" ile kendi .gpx dosyanızı sunucuya yüklemeden tamamen tarayıcınızda analiz edebilirsiniz.',
    captionEn:
      'Explore GPS route maps, km splits, HR Zones 1–5, cardiac drift, A vs B run comparison, and the 24 km ACWR roadmap using synthetic demo runs — or click "+ GPX/FIT" to analyze your own .gpx file 100% privately in your browser.',
    embedUrl: '/demos/run-lab/index.html',
    room: 'projects',
  },
  {
    slug: 'pid-lidar',
    projectId: 'pid-lidar',
    title: 'PID & 2D LiDAR Otonom Kontrol Simülatörü',
    titleEn: 'PID & 2D LiDAR Autonomous Control Simulator',
    kicker: 'İnteraktif · 4 Mod · 60 FPS',
    kickerEn: 'Interactive · 4 Modes · 60 FPS',
    caption:
      'Üst sekmelerden Hız Sabitleme (Mod A), Şerit Takibi + 2D LiDAR + Pure Pursuit / Stanley / Ghost Car (Mod B), CAN-Bus Log Parser (Mod C) ve Otonom Park (Mod D) arasında geçiş yapabilir; Kp/Ki/Kd katsayılarını ve sensör arızalarını canlı test edebilirsiniz.',
    captionEn:
      'Switch between Cruise Control (Mode A), Lane Keeping + 2D LiDAR + Pure Pursuit / Stanley / Ghost Car (Mode B), CAN-Bus Log Parser (Mode C), and Autonomous Parking (Mode D). Tune Kp/Ki/Kd gains and inject sensor faults live.',
    embedUrl: '/demos/pid-lidar/index.html',
    room: 'projects',
  },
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
