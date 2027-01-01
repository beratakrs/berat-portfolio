import type { ProjectCategory, ProjectItem } from 'app/data/projects'

export type Locale = 'tr' | 'en'

export const UI_COPY = {
  tr: {
    nav: {
      about: 'Hakkımda',
      projects: 'Projeler',
      approach: 'Yaklaşım',
      experience: 'Deneyim',
      goals: 'Hedeflerim',
      blog: 'Yazılar',
      contactCta: 'İletişime Geç',
      mainNavLabel: 'Ana gezinme',
      mobileNavLabel: 'Mobil gezinme',
      openMenu: 'Menüyü aç',
      closeMenu: 'Menüyü kapat',
      languageSwitchLabel: 'Dil seçimi',
    },
    hero: {
      tags: ['İzmir', 'Full-stack Geliştirme', 'Otonom Sistemler'],
      exploreProjects: 'Projeleri İncele',
      scheduleCall: 'Görüşme Planla',
      defaultHeadline:
        'Fikirleri çalışan ürünlere, karmaşık sistemleri sade deneyimlere dönüştürüyorum.',
      defaultDescription:
        'Ege Üniversitesi Bilgisayar Mühendisliği (%100 İngilizce) öğrencisiyim. Full-stack web platformları ve otonom araç yazılımları geliştiriyorum.',
      defaultCaptionKicker: 'Güncel Odak · 2026',
      defaultCaptionTitle: 'Full-stack platformlar ve otonom araç yazılımları',
      metrics: [
        {
          value: 'Ege Üni.',
          label: 'Bilgisayar Mühendisliği · %100 İngilizce',
        },
        {
          value: '13 Proje',
          label: 'Web, yapay zekâ, CPU mimarisi, 3D WebGL, CFD, optik ve finans',
        },
        {
          value: 'Full-stack',
          label: 'Ürün fikrinden üretim ve SEO optimizasyonuna',
        },
        {
          value: 'ROS 2',
          label: 'Otonom sürüş ve kontrol sistemleriyle pratik deneyim',
        },
      ],
    },
    marquee: [
      'Seçili Çalışmalar',
      'Full-stack Web',
      'Otonom Sistemler',
      'Ürün Mühendisliği',
      'Açık Kaynak',
      'Eğitim',
    ],
    projects: {
      kicker: 'Seçili Arşiv',
      title: 'Öne Çıkan Projeler',
      categoriesLabel: 'Proje kategorileri',
      openProjectSuffix: 'proje detaylarını aç',
      categoryLabels: {
        Tümü: 'Tümü',
        'Web Platformu': 'Web Platformu',
        'Veri & Analitik': 'Veri & Analitik',
        'Otonom Sistemler': 'Otonom Sistemler',
        Eğitim: 'Eğitim',
        'Yapay Zeka': 'Yapay Zeka',
      } as Record<ProjectCategory, string>,
    },
    modal: {
      closeLabel: 'Proje penceresini kapat',
      copyLink: 'Bağlantıyı Kopyala',
      copiedLink: 'Bağlantı Kopyalandı',
      visitSite: 'Siteyi Ziyaret Et',
      problem: 'Problem',
      architecture: 'Mimari Karar',
      outcome: 'Ölçülen Sonuç',
      techStack: 'Kullanılan Teknoloji:',
      previous: 'Önceki',
      next: 'Sonraki',
    },
    principles: {
      kicker: 'Nasıl çalışıyorum',
      title: 'Kod kadar düşünceyi de tasarlıyorum.',
      description:
        'Bir projeyi yalnızca teslim edilecek ekranlar olarak değil, zaman içinde büyüyecek bir sistem olarak ele alıyorum.',
      items: [
        {
          number: '01.',
          title: 'Önce çalışan sistem',
          description:
            'Fikri hızlıca doğrulanabilir küçük parçalara ayırır, gerçek kullanıcı ve gerçek veriyle ölçülebilen bir temel kurarım.',
        },
        {
          number: '02.',
          title: 'Sade ama ölçeklenebilir',
          description:
            'Bileşen sınırlarını, veri akışını ve sorumlulukları baştan netleştirerek büyüdükçe kırılmayan sistemler tasarlarım.',
        },
        {
          number: '03.',
          title: 'Öğrenilebilir deneyim',
          description:
            'Teknik olarak güçlü ürünlerin aynı zamanda anlaşılır, erişilebilir ve kullanıcıyı yönlendiren bir arayüze sahip olmasına önem veririm.',
        },
      ],
    },
    experience: {
      kicker: 'Deneyim',
      title: 'Şimdiye kadar.',
      items: [
        {
          period: 'Güncel',
          role: 'Bilgisayar Mühendisliği Öğrencisi',
          company: 'Ege Üniversitesi · İzmir',
          summary:
            'Kendi ürünlerimi geliştirirken web platformları, veri yapıları ve otonom araç yazılımları üzerine çalışıyorum.',
        },
        {
          period: '2025 – Güncel',
          role: 'Full-stack Geliştirici',
          company: 'Bağımsız projeler',
          summary:
            'Next.js ve Supabase tabanlı ürünler geliştiriyor, üretim süreçlerinde performans ve SEO konularına odaklanıyorum.',
        },
        {
          period: '2024 – Güncel',
          role: 'Robotik & Yazılım Geliştiricisi',
          company: 'TEKNOFEST Robotaksi hazırlığı',
          summary:
            'PID kontrolü, 2D LiDAR ve ROS 2 bileşenlerini simülasyon ve otonom sürüş senaryolarında uyguluyorum.',
        },
      ],
    },
    contact: {
      kicker: 'İletişim',
      title: 'Bir fikrin mi var? Konuşalım.',
      description:
        'Projelerim hakkında bir sorun, geri bildirimin ya da paylaşmak istediğin bir fikrin varsa aşağıdan doğrudan bana yazabilirsin.',
      nameLabel: 'Ad Soyad',
      namePlaceholder: 'Adın Soyadın',
      emailLabel: 'E-posta Adresin',
      emailPlaceholder: 'ornek@mail.com',
      messageLabel: 'Mesajın',
      messagePlaceholder:
        'Aklındakini kısaca yazabilirsin...',
      responseNote: 'Mesajın doğrudan e-postama düşer.',
      submitCta: 'Gönder',
      sendingCta: 'Gönderiliyor...',
      successMessage:
        'Mesajın ulaştı, teşekkürler! En kısa sürede dönüş yapacağım.',
      errorMessage:
        'Mesaj gönderilirken bir sorun oluştu. Tekrar deneyebilir veya doğrudan e-posta atabilirsin.',
    },
    blog: {
      kicker: 'Yazılar',
      title: 'Yazılar',
      description:
        'Kendi fikirlerimi, teknoloji ve mühendislik üzerine notlarımı, ilgimi çeken dizi/film incelemelerini burada paylaşıyorum.',
      allFilter: 'Tümü',
      articleUnit: 'yazı',
      wordsUnit: 'kelime',
      minReadUnit: 'dk okuma',
      backToBlog: 'Tüm yazılara dön',
      continueReading: 'Okumaya Devam Et',
      nextArticle: 'Sonraki Yazı',
      prevArticle: 'Önceki Yazı',
      readingProgressLabel: 'Okuma ilerlemesi',
      empty: 'Bu kategoride henüz yayınlanmış yazı yok.',
      categoryLabels: {
        Düşünceler: 'Düşünceler',
        Teknoloji: 'Teknoloji',
        Mühendislik: 'Mühendislik',
        İnceleme: 'İnceleme',
      },
    },
    goals: {
      kicker: 'Yol Haritası · 2027',
      title: '2027 Hedeflerim',
      description:
        'Bu yıl odaklandığım ürün, mühendislik ve kişisel gelişim hedeflerimi burada açık şekilde takip ediyorum.',
      progressLabel: 'Genel İlerleme',
      completedOf: 'tamamlandı',
      allFilter: 'Tümü',
      statusLabels: {
        planned: 'Planlandı',
        in_progress: 'Devam Ediyor',
        completed: 'Tamamlandı',
      },
      categoryLabels: {
        Yazılım: 'Yazılım',
        'Otonom / Robotik': 'Otonom / Robotik',
        Kariyer: 'Kariyer',
        Kişisel: 'Kişisel',
      },
      visitLink: 'Bağlantıyı Aç',
      empty: 'Bu filtrede henüz hedef bulunmuyor.',
    },
    search: {
      buttonLabel: 'Sitede ara',
      placeholder: 'Yazı, proje, hedef veya kitap ara...',
      empty: 'Aramanla eşleşen bir içerik bulunamadı.',
      hint: 'Gezinmek için ↑↓ · Açmak için Enter · Kapatmak için Esc',
      groups: {
        article: 'Yazılar',
        project: 'Projeler',
        goal: '2027 Hedeflerim',
        book: 'Okuduğum Kitaplar',
      },
    },
  },
  en: {
    nav: {
      about: 'About',
      projects: 'Projects',
      approach: 'Approach',
      experience: 'Experience',
      goals: 'Goals',
      blog: 'Writing',
      contactCta: 'Get in Touch',
      mainNavLabel: 'Main navigation',
      mobileNavLabel: 'Mobile navigation',
      openMenu: 'Open menu',
      closeMenu: 'Close menu',
      languageSwitchLabel: 'Language selector',
    },
    hero: {
      tags: ['İzmir', 'Full-stack Engineering', 'Autonomous Systems'],
      exploreProjects: 'Explore Projects',
      scheduleCall: 'Schedule a Call',
      defaultHeadline:
        'Turning ideas into working products and complex systems into simple experiences.',
      defaultDescription:
        'Computer Engineering (100% English) student at Ege University. Building full-stack web platforms and autonomous vehicle software.',
      defaultCaptionKicker: 'Current Focus · 2026',
      defaultCaptionTitle: 'Full-stack platforms & autonomous vehicle software',
      metrics: [
        {
          value: 'Ege Univ.',
          label: 'Computer Engineering · 100% English',
        },
        {
          value: '13 Projects',
          label: 'Focused on web, AI, CPU architecture, 3D WebGL, CFD, and optics',
        },
        {
          value: 'Full-stack',
          label: 'From product idea to production and SEO optimization',
        },
        {
          value: 'ROS 2',
          label: 'Hands-on experience in autonomous driving & control systems',
        },
      ],
    },
    marquee: [
      'Selected Work',
      'Full-stack Web',
      'Autonomous Systems',
      'Product Engineering',
      'Open Source',
      'Education',
    ],
    projects: {
      kicker: 'Selected Archive',
      title: 'Featured Projects',
      categoriesLabel: 'Project categories',
      openProjectSuffix: 'open project details',
      categoryLabels: {
        Tümü: 'All',
        'Web Platformu': 'Web Platform',
        'Veri & Analitik': 'Data & Analytics',
        'Otonom Sistemler': 'Autonomous Systems',
        Eğitim: 'Education',
        'Yapay Zeka': 'AI',
      } as Record<ProjectCategory, string>,
    },
    modal: {
      closeLabel: 'Close project dialog',
      copyLink: 'Copy Link',
      copiedLink: 'Link Copied',
      visitSite: 'Visit Website',
      problem: 'Problem',
      architecture: 'Architecture',
      outcome: 'Measured Outcome',
      techStack: 'Tech Stack:',
      previous: 'Previous',
      next: 'Next',
    },
    principles: {
      kicker: 'How I work',
      title: 'I design the thinking as much as the code.',
      description:
        'I treat every project not just as screens to ship, but as a system built to evolve cleanly over time.',
      items: [
        {
          number: '01.',
          title: 'Working system first',
          description:
            'I break ideas into small, verifiable pieces quickly and build a measurable foundation backed by real users and real data.',
        },
        {
          number: '02.',
          title: 'Simple yet scalable',
          description:
            'By clarifying component boundaries, data flow, and responsibilities upfront, I design systems that stay resilient as they grow.',
        },
        {
          number: '03.',
          title: 'Intuitive experience',
          description:
            'I care deeply that technically strong products also offer clear, accessible interfaces that naturally guide the user.',
        },
      ],
    },
    experience: {
      kicker: 'Experience',
      title: 'So far.',
      items: [
        {
          period: 'Present',
          role: 'Computer Engineering Student',
          company: 'Ege University · İzmir',
          summary:
            'Working on web platforms, data structures, and autonomous vehicle software while shipping my own products.',
        },
        {
          period: '2025 – Present',
          role: 'Full-stack Developer',
          company: 'Independent projects',
          summary:
            'Building Next.js and Supabase products with a strong focus on production performance and SEO.',
        },
        {
          period: '2024 – Present',
          role: 'Robotics & Software Developer',
          company: 'TEKNOFEST Robotaxi preparation',
          summary:
            'Implementing PID control, 2D LiDAR perception, and ROS 2 components in simulation and autonomous driving scenarios.',
        },
      ],
    },
    contact: {
      kicker: 'Contact',
      title: 'Have an idea? Let’s talk.',
      description:
        'Whether you have a question about one of my projects, feedback, or just want to say hello, drop a message below.',
      nameLabel: 'Full Name',
      namePlaceholder: 'Your Name',
      emailLabel: 'Your Email',
      emailPlaceholder: 'you@example.com',
      messageLabel: 'Message',
      messagePlaceholder: 'Write what’s on your mind...',
      responseNote: 'Delivered straight to my inbox.',
      submitCta: 'Send',
      sendingCta: 'Sending...',
      successMessage:
        'Your message has been sent! I will get back to you shortly.',
      errorMessage:
        'Something went wrong while sending your message. Please try again or email me directly.',
    },
    blog: {
      kicker: 'Writing',
      title: 'Writing',
      description:
        'Essays on technology and engineering, personal thoughts, and reviews of films and series that caught my attention.',
      allFilter: 'All',
      articleUnit: 'articles',
      wordsUnit: 'words',
      minReadUnit: 'min read',
      backToBlog: 'Back to all articles',
      continueReading: 'Continue Reading',
      nextArticle: 'Next Article',
      prevArticle: 'Previous Article',
      readingProgressLabel: 'Reading progress',
      empty: 'No published articles in this category yet.',
      categoryLabels: {
        Düşünceler: 'Thoughts',
        Teknoloji: 'Technology',
        Mühendislik: 'Engineering',
        İnceleme: 'Reviews',
      },
    },
    goals: {
      kicker: 'Roadmap · 2027',
      title: '2027 Goals',
      description:
        'Publicly tracking the product, engineering, and personal growth milestones I am focusing on this year.',
      progressLabel: 'Overall Progress',
      completedOf: 'completed',
      allFilter: 'All',
      statusLabels: {
        planned: 'Planned',
        in_progress: 'In Progress',
        completed: 'Completed',
      },
      categoryLabels: {
        Yazılım: 'Software',
        'Otonom / Robotik': 'Autonomous / Robotics',
        Kariyer: 'Career',
        Kişisel: 'Personal',
      },
      visitLink: 'Open Link',
      empty: 'No goals in this filter yet.',
    },
    search: {
      buttonLabel: 'Search site',
      placeholder: 'Search articles, projects, goals, or books...',
      empty: 'No matching content found.',
      hint: 'Use ↑↓ to navigate · Enter to open · Esc to close',
      groups: {
        article: 'Writing',
        project: 'Projects',
        goal: '2027 Goals',
        book: 'Books Read',
      },
    },
  },
} as const

type ProjectTranslation = Partial<
  Pick<
    ProjectItem,
    | 'title'
    | 'role'
    | 'summary'
    | 'highlightMetric'
    | 'imageAlt'
    | 'client'
    | 'problem'
    | 'architecture'
    | 'outcome'
    | 'metrics'
  >
>

const PROJECT_TRANSLATIONS_EN: Record<string, ProjectTranslation> = {
  'neural-network': {
    title: '3D Neural Network Visualizer',
    role: '3D WebGL & AI Developer',
    summary:
      'Interactive 3D neural network laboratory rendering forward passes, backpropagation, activation pulses, and live decision boundaries in real time with custom GLSL shaders.',
    highlightMetric: 'Real-Time 3D WebGL · GLSL',
    imageAlt:
      '3D neural network visualization with curved synapse filaments, glowing neurons, and activation pulses',
    client: 'Deep Learning & 3D Data Visualization',
    problem:
      'Weight updates, gradient flow, layer activations, and evolving decision boundaries often remain abstract when studied only through matrix equations.',
    architecture:
      'Combined a custom TypeScript neural engine (XOR, Spiral, Circles, and interactive grid drawing datasets), a Zustand simulation bridge, custom GLSL neuron/synapse/pulse shaders, a live decision boundary canvas, loss chart, and clickable neuron inspector in one 3D FUI.',
    outcome:
      'Visitors can tweak layer architecture, activation functions, and learning rate on the fly, step through or play live training, and click any 3D neuron to inspect its weights and gradients.',
    metrics: [
      { value: '3D GLSL', label: 'Custom neuron, synapse & pulse shaders' },
      { value: 'Live Backprop', label: 'Real-time training on XOR, Spiral, Circles & draw pad' },
      { value: 'FUI Telemetry', label: 'Decision boundary map, loss curve & neuron inspector' },
    ],
  },
  'pdf-studio': {
    title: 'PDF Studio — Local PDF Builder & Merger',
    role: 'Full-stack & Client-Side Developer',
    summary:
      'Privacy-first PDF studio running 100% in the browser with zero uploads — merge PDF, JPG, PNG, WebP, and iPhone HEIC files with drag-and-drop reordering, cropping, document scan filters, compression, and page numbering.',
    highlightMetric: '100% Client-Side · Zero Upload',
    imageAlt:
      'Privacy-first local PDF merger, page reorder grid, and document crop interface',
    client: 'Personal Productivity & Privacy-First Web Tool',
    problem:
      'Online PDF tools upload sensitive documents (IDs, contracts, study notes) to remote servers and impose file size or daily usage limits.',
    architecture:
      'Combined pdf-lib, a locally bundled pdf.js worker, heic2any, and an HTML5 Canvas image pipeline entirely on the client. Added @dnd-kit touch/desktop reordering, freeform crop, document scan filters, A4/margin/compression profiles, and live size estimation.',
    outcome:
      'Users can merge, crop, filter, compress, and export multi-page PDFs — including iPhone HEIC photos — in seconds without a single byte leaving their device.',
    metrics: [
      { value: '100% Local', label: 'Files never leave your browser' },
      { value: 'PDF + HEIC', label: 'PDF, JPG, PNG, WebP & iPhone HEIC support' },
      { value: 'Crop & Scan', label: 'Drag-and-drop reorder, filters & compression' },
    ],
  },
  'mc-816': {
    title: 'MC-816 — Interactive Micro-Computer Simulator',
    role: 'Systems Architecture & Emulator Developer',
    summary:
      'Interactive virtual computer featuring an 8-bit CPU, 16-bit address bus, 3-stage pipeline, L1 cache, MMU, DMA, interrupt controller, live Assembly compiler, 16x16 GPU, and a working Micro-OS desktop.',
    highlightMetric: 'Full-Stack Emulator · Micro-OS',
    imageAlt:
      'MC-816 interactive micro-computer motherboard, CPU, RAM, GPU, and system bus simulation',
    client: 'Computer Architecture & Systems Programming',
    problem:
      'CPU fetch-decode-execute cycles, system buses, MMIO, hardware interrupts, L1 caching, and how an operating system boots on bare hardware often feel disconnected in textbooks.',
    architecture:
      'Combined a custom 8-bit/16-bit ISA, live Assembler, 3-stage pipeline, L1 cache, MMU, DMA controller, UART serial terminal, 4 KB virtual disk filesystem, 16x16 VRAM GPU, Web Audio chip, and Micro-OS + Snake on one interactive motherboard canvas.',
    outcome:
      'Visitors can write and assemble custom Assembly code directly in the browser, step through clock cycles, boot Micro-OS from BIOS, open the GUI desktop, and play Snake on the virtual GPU.',
    metrics: [
      { value: '8-bit / 16-bit', label: 'CPU, ALU, 3-stage pipeline & address bus' },
      { value: 'Assembly + OS', label: 'Live assembler, BIOS boot & Micro-OS GUI' },
      { value: 'L1 · MMU · DMA', label: 'Cache, IRQ controller, UART & 16x16 GPU' },
    ],
  },
  ototeshis: {
    title: 'ototeshis.com.tr',
    role: 'Founding Developer',
    summary:
      'Catalog of chronic vehicle issues, model comparison, and community platform.',
    highlightMetric: 'Live platform',
    imageAlt: 'Dark developer workspace',
    client: 'Independent product',
    problem:
      'Car owners had to hunt for chronic issues across scattered forums and struggled to compare models and engine options.',
    architecture:
      'Combined Next.js App Router, a structured Supabase data model, and SEO-focused content pages into a single production platform.',
    outcome:
      'Built a scalable foundation that makes discovering, comparing, and community-verifying vehicle faults effortless.',
    metrics: [
      { value: 'Next.js', label: 'Production web application' },
      { value: 'Supabase', label: 'Data & community backend' },
      { value: 'SEO', label: 'Organic discovery architecture' },
    ],
  },
  'pid-lidar': {
    title: 'PID & 2D LiDAR Simulator',
    role: 'Simulation Developer',
    summary:
      'Interactive autonomous driving and control simulator built for TEKNOFEST Robotaxi preparation.',
    highlightMetric: 'Real-time control',
    client: 'TEKNOFEST Robotaxi preparation',
    problem:
      'Testing control algorithms directly on a physical vehicle was costly and hard to reproduce consistently.',
    architecture:
      'Unified a PID control loop, 2D LiDAR perception layer, and ROS 2 messaging inside an interactive simulation environment.',
    outcome:
      'Delivered a development tool for safely and repeatably observing autonomous driving behaviors.',
    metrics: [
      { value: 'PID', label: 'Control algorithm' },
      { value: '2D', label: 'LiDAR perception layer' },
      { value: 'ROS 2', label: 'Robotics messaging' },
    ],
  },
  'algorithm-visualizer': {
    title: 'Algorithm & CS Visualizer',
    role: 'Open Source Developer',
    summary:
      'Open-source tool that makes data structures and algorithms concrete and visual.',
    highlightMetric: 'Open source',
    imageAlt: 'Technical drafting tools on a dark surface',
    client: 'Student & developer community',
    problem:
      'Learning algorithms through code alone often leaves the internal mechanics of data structures abstract and invisible.',
    architecture:
      'Paired C and Python implementations with step-by-step visual state transitions and educational walkthroughs.',
    outcome:
      'Created an accessible toolkit for learning complex algorithmic ideas through hands-on experimentation.',
    metrics: [
      { value: 'C', label: 'Core algorithm implementations' },
      { value: 'Python', label: 'Interactive learning flow' },
      { value: 'OSS', label: 'Open to community contributions' },
    ],
  },
  'jarvis-core': {
    title: 'jarvis-core',
    role: 'Prototype Developer',
    summary: 'Modular local personal assistant prototype.',
    highlightMetric: 'Modular architecture',
    imageAlt: 'Dark optical lens and precision mechanism',
    client: 'Personal R&D',
    problem:
      'As personal assistant features grew inside monolithic prototypes, adding new capabilities safely became increasingly difficult.',
    architecture:
      'Decoupled local Python modules, Gemini API integration, and OpenCV-based computer vision components.',
    outcome:
      'Established an extensible assistant core where new capabilities can be added and tested independently.',
    metrics: [
      { value: 'Python', label: 'Local application core' },
      { value: 'Gemini', label: 'Language model integration' },
      { value: 'OpenCV', label: 'Computer vision module' },
    ],
  },
  'run-lab': {
    title: 'run-lab (Personal Running & Performance Lab)',
    role: 'Developer & Data Engineer',
    summary:
      'Local Windows desktop app that parses Apple Health (.zip), Strava, and Garmin (.gpx, .fit, .csv) running data for GPS maps, HR zones, biomechanics, and ACWR injury-risk analytics.',
    highlightMetric: 'Local telemetry lab',
    imageAlt: 'run-lab running telemetry and performance analytics interface',
    client: 'Personal Performance & R&D',
    problem:
      'Raw running telemetry from Apple Watch, Strava, and Garmin lived across fragmented formats, and deeper metrics like Aerobic Decoupling, ACWR load, and biomechanics were locked behind paid subscriptions.',
    architecture:
      'Built a multi-format parser in Python using streaming XML ElementTree, garmin-fit-sdk, and gpxpy; physiological analytics with Pandas & NumPy; an interactive pywebview (Edge WebView2) + Plotly.js UI; and a local HTTP server for live JARVIS AR HUD widgets.',
    outcome:
      'Unified GPS route mapping, km splits, HR Zones 1–5, cadence/power/ground-contact biomechanics, A vs B run comparison, ACWR injury-risk tracking, and a 24 km roadmap into a single local lab.',
    metrics: [
      { value: '4 Formats', label: 'Apple .zip, .gpx, .fit & .csv parsing' },
      { value: 'ACWR & Z1–5', label: 'Injury risk, HR & biomechanics' },
      { value: 'JARVIS HUD', label: 'Live local HTTP / widget bridge' },
    ],
  },
  'wind-tunnel': {
    title: 'Automotive Wind Tunnel (2D LBM CFD)',
    role: 'Simulation & CFD Developer',
    summary:
      'Real-time 60 FPS browser Lattice Boltzmann (D2Q9) fluid dynamics wind tunnel with modular spoiler/splitter placement and live Cd, Cl, and Downforce telemetry.',
    highlightMetric: 'Real-time LBM CFD',
    imageAlt: '2D Lattice Boltzmann automotive wind tunnel airflow simulation',
    client: 'Personal Engineering & R&D',
    problem:
      'Exploring automotive aerodynamics concepts like drag (Cd), downforce (Cl), and vortex shedding usually requires heavy desktop CFD suites and long meshing setups.',
    architecture:
      'Engineered a 240×120 D2Q9 Lattice Boltzmann solver isolated from React re-renders, cubic Bézier vehicle silhouettes (Sedan, F1, SUV, Teardrop), draggable modular aero parts, and an 820-particle live Canvas renderer.',
    outcome:
      'Delivered an interactive wind tunnel where visitors tune wind speed, viscosity, wing angle of attack, and freehand obstacles while watching real-time Cd, Cl, Downforce (kg), and Reynolds readouts.',
    metrics: [
      { value: '240×120', label: 'Live D2Q9 Lattice Boltzmann grid' },
      { value: '4 Vehicles', label: 'Sedan, F1, SUV & Teardrop silhouettes' },
      { value: 'Cd & Cl', label: 'Real-time Downforce (kg/N) & Reynolds' },
    ],
  },
  'optics-lab': {
    title: 'Geometric Optics & Refraction Lab',
    role: 'Physics Engine & UI Developer',
    summary:
      'Interactive 2D ray-tracing optics lab simulating Snell’s Law, Cauchy rainbow dispersion, Total Internal Reflection (TIR), mirrors, and lenses in real time.',
    highlightMetric: 'Live 2D Ray Tracing',
    imageAlt: '2D geometric optics prism and light refraction simulation',
    client: 'Education & Physics Visualization',
    problem:
      'Concepts like prism spectral dispersion, critical angles, total internal reflection, and lens focusing often remain abstract in static textbook diagrams.',
    architecture:
      'Built a zero-dependency pure TypeScript 2D ray-tracing engine implementing Snell & Fresnel physics, Cauchy wavelength dispersion, and a draggable/rotatable interactive Canvas workbench.',
    outcome:
      'Enables hands-on experimentation with laser, parallel beam, and point sources across prisms, mirrors, convex/concave lenses, blocks, and spheres with live IOR (1.00–2.42) and angle readouts.',
    metrics: [
      { value: 'Cauchy', label: 'Real white-light spectral dispersion' },
      { value: '6 Optics', label: 'Prism, mirror, 2 lenses, block & sphere' },
      { value: 'IOR 1–2.42', label: 'Snell, Fresnel & Total Internal Reflection' },
    ],
  },
  'faiz-enflasyon': {
    title: 'Compound Interest vs. Inflation Simulator',
    role: 'Developer & Data Visualization',
    summary:
      'Interactive financial simulator comparing nominal compound growth against inflation-adjusted real purchasing power across 4 economic scenarios and a tangible everyday basket.',
    highlightMetric: 'Nominal vs. Real Analysis',
    imageAlt: 'Compound interest and inflation purchasing power simulator',
    client: 'Financial Literacy & Interactive Tool',
    problem:
      'In high-interest, high-inflation environments, rising nominal balances can mask real purchasing-power erosion when viewed only as abstract percentages.',
    architecture:
      'Built a zero-dependency React & TypeScript financial engine modeling compound interest, real returns, and inflation-adjusted basket equivalents with custom editorial controls.',
    outcome:
      'Lets users test 4 preset macroeconomic scenarios or tune interest, inflation, and time horizons live to see real purchasing power in everyday items.',
    metrics: [
      { value: '4 Scenarios', label: 'Cash, Break-even, Real Gain & Calm' },
      { value: 'Real Basket', label: 'Coffee, cinema & gold equivalents' },
      { value: '0 Deps', label: 'Pure TypeScript & custom UI engine' },
    ],
  },
  '3d-engine': {
    title: '3D Internal Combustion Engine & Dyno Simulator',
    role: '3D Graphics & Physics Developer',
    summary:
      'Interactive Three.js 3D cutaway simulator for I3, I4, I6, V6, and V8 engines featuring turbocharging, gasoline/diesel cycles, 6-speed drivetrain, thermal load, procedural audio, and live dyno telemetry.',
    highlightMetric: 'Real-time 3D WebGL',
    imageAlt: '3D internal combustion engine crankshaft, pistons, turbo and dyno simulation',
    client: 'Automotive Engineering & 3D Visualization',
    problem:
      'Crank-slider kinematics, firing orders, valvetrain timing, turbocharging, and thermal loads are hard to grasp intuitively from static 2D diagrams.',
    architecture:
      'Built a procedural 3D engine assembly in React Three Fiber & Drei (crankshaft, pistons, valvetrain, cutaway block, intake/exhaust, turbo), paired with real-time kinematics, thermal/drivetrain physics, inspectable parts, and Web Audio sound synthesis.',
    outcome:
      'Lets users switch seamlessly across 5 engine architectures, NA/turbo, gasoline/diesel, 6 gears, and 0.05x slow motion while inspecting live torque/horsepower dyno curves.',
    metrics: [
      { value: '5 Layouts', label: 'I3, I4, I6, V6 & V8 firing kinematics' },
      { value: 'Turbo & Dyno', label: 'Live torque/HP curve & 6-speed gearbox' },
      { value: 'Web Audio', label: 'RPM & cylinder-aware procedural sound' },
    ],
  },
  devtree: {
    title: 'DevTree — Beyond Vibecoding',
    role: 'Interactive Map & Content Designer',
    summary:
      'Interactive 2D software engineering concept tree across 8 core branches with progressive disclosure, live search, real-world context, and Vibecoding risk warnings.',
    highlightMetric: '2D Interactive Concept Tree',
    imageAlt: 'DevTree 2D computer science and software engineering concept tree',
    client: 'Software Engineering & Vibecoding Guide',
    problem:
      'Building with AI code generation (vibecoding) without understanding architecture, security, databases, and systems fundamentals introduces silent production bugs and technical debt.',
    architecture:
      'Built a collision-free horizontal tree layout on @xyflow/react with progressive disclosure, instant concept search, category filters, and a detail drawer featuring tailored Vibecoding warnings.',
    outcome:
      'Brings programming, CS fundamentals, architecture, web, security, AI, DevOps, and low-level systems into one searchable, interactive visual roadmap.',
    metrics: [
      { value: '8 Branches', label: 'From programming to security & embedded' },
      { value: 'Live Search', label: 'React Flow map jumping straight to concepts' },
      { value: 'Vibecoding', label: 'Real production risk & warning on every node' },
    ],
  },
}

export function localizeProject(
  project: ProjectItem,
  locale: Locale
): ProjectItem {
  if (locale === 'tr') return project
  const tr = PROJECT_TRANSLATIONS_EN[project.id]
  if (!tr) return project
  return {
    ...project,
    ...tr,
  }
}

export function formatLocalizedDate(date: string, locale: Locale) {
  const normalized = date.includes('T') ? date : `${date}T00:00:00`
  const targetDate = new Date(normalized)
  return targetDate.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}
