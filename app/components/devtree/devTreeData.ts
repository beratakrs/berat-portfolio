export type DevTreeCategory =
  | "root"
  | "programming"
  | "cs"
  | "development"
  | "web"
  | "security"
  | "ai"
  | "tools"
  | "systems";

export type DevTreeStatus = "mastered" | "learning" | "planned";

export type DevTreeLevel = 0 | 1 | 2 | 3;

export interface DevTreeNode {
  id: string;
  title: string;
  parentId: string | null;
  category: DevTreeCategory;
  level: DevTreeLevel;
  status: DevTreeStatus;
  summary: string;
  vibecodingWarning: string;
  realWorldLink?: string;
}

export interface CategoryMeta {
  label: string;
  accent: string;
  badgeBg: string;
  border: string;
}

export const CATEGORY_META: Record<DevTreeCategory, CategoryMeta> = {
  root: {
    label: "Core",
    accent: "#38BDF8",
    badgeBg: "rgba(56, 189, 248, 0.14)",
    border: "rgba(56, 189, 248, 0.45)",
  },
  programming: {
    label: "Programming",
    accent: "#60A5FA",
    badgeBg: "rgba(96, 165, 250, 0.12)",
    border: "rgba(96, 165, 250, 0.35)",
  },
  cs: {
    label: "Computer Science",
    accent: "#818CF8",
    badgeBg: "rgba(129, 140, 248, 0.12)",
    border: "rgba(129, 140, 248, 0.35)",
  },
  development: {
    label: "Software Development",
    accent: "#34D399",
    badgeBg: "rgba(52, 211, 153, 0.12)",
    border: "rgba(52, 211, 153, 0.35)",
  },
  web: {
    label: "Web & Frontend",
    accent: "#38BDF8",
    badgeBg: "rgba(56, 189, 248, 0.12)",
    border: "rgba(56, 189, 248, 0.35)",
  },
  security: {
    label: "Security",
    accent: "#F87171",
    badgeBg: "rgba(248, 113, 113, 0.12)",
    border: "rgba(248, 113, 113, 0.35)",
  },
  ai: {
    label: "AI & Modern Eng.",
    accent: "#C084FC",
    badgeBg: "rgba(192, 132, 252, 0.12)",
    border: "rgba(192, 132, 252, 0.35)",
  },
  tools: {
    label: "Tools & Deployment",
    accent: "#FBBF24",
    badgeBg: "rgba(251, 191, 36, 0.12)",
    border: "rgba(251, 191, 36, 0.35)",
  },
  systems: {
    label: "Systems & Low-Level",
    accent: "#2DD4BF",
    badgeBg: "rgba(45, 212, 191, 0.12)",
    border: "rgba(45, 212, 191, 0.35)",
  },
};

export const DEV_TREE_NODES: DevTreeNode[] = [
  // =========================================================================
  // LEVEL 0: ROOT
  // =========================================================================
  {
    id: "root",
    title: "Software Engineering",
    parentId: null,
    category: "root",
    level: 0,
    status: "planned",
    summary:
      "Yazılım mühendisliği, yalnızca çalışan kod üretmek değil; sürdürülebilir, güvenli, test edilebilir ve ölçeklenebilir sistemler tasarlama disiplinidir. Programlama dillerinden donanım yakınlığına, güvenlikten yapay zeka entegrasyonuna kadar tüm katmanların birlikte yönetilmesini kapsar.",
    vibecodingWarning:
      "Yapay zeka tekil özellikleri hızlıca çalıştırabilir ama sistem genelindeki mimari tutarlılığı, güvenlik sınırlarını ve bakım maliyetini gözetmez. Prompt çıktısını 'çalışıyor' diye kabul etmek yerine sistemin bütününe etkisini denetle.",
    realWorldLink:
      "DevTree — Kişisel mühendislik haritası ve uçtan uca üretim sistemleri.",
  },

  // =========================================================================
  // A) PROGRAMMING
  // =========================================================================
  {
    id: "programming",
    title: "Programming",
    parentId: "root",
    category: "programming",
    level: 1,
    status: "planned",
    summary:
      "Problemleri makinenin yürütebileceği kesin, okunabilir ve verimli talimatlara dönüştürme becerisidir. Dillerin sözdiziminden öte, veri modelleme, paradigma seçimi ve algoritmik düşünme yetkinliğini içerir.",
    vibecodingWarning:
      "LLM'ler gereksiz karmaşıklıkta veya hedef dilin deyimlerine (idioms) uymayan kod üretebilir. Üretilen kodun gerçekten problemi en sade ve doğru şekilde çözüp çözmediğini satır satır oku.",
    realWorldLink: "Çok dilli servisler, CLI araçları ve algoritma çözümleri.",
  },
  {
    id: "prog-languages",
    title: "Languages",
    parentId: "programming",
    category: "programming",
    level: 2,
    status: "planned",
    summary:
      "Her programlama dili farklı bir bellek modeli, tip sistemi ve çalışma zamanı (runtime) ödünleşimi sunar. Doğru problem için doğru dili seçebilmek mühendislik olgunluğunun temel göstergesidir.",
    vibecodingWarning:
      "Yapay zeka bir dilin alışkanlıklarını başka bir dile taşıyabilir (örneğin Python tarzı dinamik kalıpları katı TypeScript veya C++ koduna zorlamak). Dilin güncel sürüm özelliklerini ve derleyici uyarılarını mutlaka doğrula.",
    realWorldLink: "Sistem katmanında C/C++, webde TypeScript, veride SQL/Python.",
  },
  {
    id: "lang-c",
    title: "C",
    parentId: "prog-languages",
    category: "programming",
    level: 3,
    status: "planned",
    summary:
      "Donanıma en yakın yüksek seviyeli sistem dilidir; bellek adresleri, pointer aritmetiği ve manuel bellek yönetimi doğrudan geliştiricinin kontrolündedir. İşletim sistemleri, derleyiciler ve gömülü yazılımların temel yapı taşıdır.",
    vibecodingWarning:
      "AI üretimi C kodlarında buffer overflow, null pointer dereference, serbest bırakılmamış bellek (memory leak) ve tanımsız davranış (undefined behavior) çok sık görülür. Derlerken mutlaka `-Wall -Wextra` ve AddressSanitizer kullan.",
    realWorldLink: "Mikrodenetleyici sürücüleri, Linux çekirdek modülleri.",
  },
  {
    id: "lang-cpp",
    title: "C++",
    parentId: "prog-languages",
    category: "programming",
    level: 3,
    status: "planned",
    summary:
      "C'nin donanım kontrolünü sıfır maliyetli soyutlamalar (zero-cost abstractions), RAII ve şablonlarla birleştiren yüksek performanslı bir dildir. Oyun motorları, robotik, finansal sistemler ve yüksek verimli sunucularda tercih edilir.",
    vibecodingWarning:
      "Yapay zeka çoğu zaman eski C++98/03 alışkanlıklarıyla ham `new/delete` yazar ve `std::unique_ptr` / RAII kalıplarını atlar. Sahiplik (ownership), kopyalama maliyetleri ve dangling reference risklerini kontrol et.",
    realWorldLink: "ROS 2 düğümleri, gerçek zamanlı görüntü işleme ve oyun motorları.",
  },
  {
    id: "lang-python",
    title: "Python",
    parentId: "prog-languages",
    category: "programming",
    level: 3,
    status: "learning",
    summary:
      "Okunabilirliği yüksek, zengin ekosisteme sahip dinamik bir dildir. Veri bilimi, yapay zeka, otomasyon betikleri ve hızlı backend prototiplemede standart araçtır.",
    vibecodingWarning:
      "AI sıkça mutable default argument (`def f(x=[])`), eksik type hint veya `except Exception: pass` gibi hataları yutan kalıplar yazar. Sanal ortam (venv/uv), bağımlılık sabitleme ve bellek kullanımını mutlaka denetle.",
    realWorldLink: "FastAPI servisleri, veri işleme pipeline'ları ve AI ajan betikleri.",
  },
  {
    id: "lang-java",
    title: "Java",
    parentId: "prog-languages",
    category: "programming",
    level: 3,
    status: "learning",
    summary:
      "JVM üzerinde çalışan, güçlü statik tip sistemine ve olgun kurumsal ekosisteme sahip nesne yönelimli bir dildir. Büyük ölçekli bankacılık, e-ticaret ve dağıtık backend sistemlerinde yaygın kullanılır.",
    vibecodingWarning:
      "LLM'ler gereksiz boilerplate, eski Java 8 kalıpları veya yanlış `equals/hashCode` implementasyonları üretebilir. Modern Java (records, pattern matching) kullanımını ve null güvenliğini (`Optional`) gözden geçir.",
    realWorldLink: "Spring Boot tabanlı kurumsal mikroservisler.",
  },
  {
    id: "lang-ts-js",
    title: "TypeScript / JavaScript",
    parentId: "prog-languages",
    category: "programming",
    level: 3,
    status: "planned",
    summary:
      "JavaScript web tarayıcılarının ve Node.js ekosisteminin evrensel dilidir; TypeScript ise buna statik tip güvenliği ekleyerek büyük kod tabanlarında hataları derleme zamanında yakalar. Full-stack modern web geliştirmesinin ana omurgasıdır.",
    vibecodingWarning:
      "Yapay zeka tip hatası aldığında `any`, `as unknown as X` veya `@ts-ignore` ile sorunu gizlemeye meyillidir. `strict: true` ayarını açık tut, asenkron `Promise` hata yakalamalarını ve `undefined` durumlarını doğrula.",
    realWorldLink: "Next.js App Router portföy, etkileşimli haritalar ve Node.js API'leri.",
  },
  {
    id: "lang-sql",
    title: "SQL",
    parentId: "prog-languages",
    category: "programming",
    level: 3,
    status: "learning",
    summary:
      "İlişkisel veritabanlarında veri tanımlama, sorgulama ve bütünlük kurallarını yönetme dilidir. Küme tabanlı (set-based) düşünmeyi gerektirir ve uygulama performansının en kritik belirleyicilerinden biridir.",
    vibecodingWarning:
      "AI kolayca N+1 sorgu üreten ORM kodları, eksik `WHERE` koşulları veya indeks kullanmayan `SELECT *` sorguları yazabilir. Üretim öncesi `EXPLAIN ANALYZE` ile sorgu planını ve veri tipi uyumunu mutlaka incele.",
    realWorldLink: "PostgreSQL raporlama sorguları, analitik görünümler ve migrasyonlar.",
  },

  {
    id: "prog-oop",
    title: "OOP & Paradigms",
    parentId: "programming",
    category: "programming",
    level: 2,
    status: "planned",
    summary:
      "Nesne yönelimli, fonksiyonel ve prosedürel programlama paradigmaları kodu nasıl organize ettiğimizi belirler. Karmaşıklığı yönetmek için veri ile davranışı anlamlı sınırlar içinde gruplamayı sağlar.",
    vibecodingWarning:
      "Yapay zeka basit bir fonksiyonla çözülebilecek işler için gereksiz soyut sınıflar ve derin kalıtım ağaçları kurabilir. 'Gerçekten bu soyutlamaya ihtiyaç var mı?' sorusunu sor.",
    realWorldLink: "Domain modelleme ve yeniden kullanılabilir bileşen kütüphaneleri.",
  },
  {
    id: "oop-encapsulation",
    title: "Encapsulation",
    parentId: "prog-oop",
    category: "programming",
    level: 3,
    status: "planned",
    summary:
      "Bir nesnenin iç durumunu (state) dış dünyadan gizleyip yalnızca kontrollü arayüzler üzerinden erişime açma prensibidir. Yanlış durum geçişlerini engelleyerek modüller arası bağımlılığı azaltır.",
    vibecodingWarning:
      "AI tüm alanları `public` bırakıp her biri için anlamsız getter/setter yazarak sahte bir kapsülleme oluşturabilir. Değişmezlik (invariants) kurallarının gerçekten içeride korunduğundan emin ol.",
    realWorldLink: "Ödeme veya sipariş durum makinesi (state machine) sınıfları.",
  },
  {
    id: "oop-abstraction",
    title: "Abstraction",
    parentId: "prog-oop",
    category: "programming",
    level: 3,
    status: "planned",
    summary:
      "Gereksiz uygulama ayrıntılarını gizleyerek yalnızca kullanıcının ihtiyaç duyduğu temel davranış sözleşmesini öne çıkarma yaklaşımıdır. Alt katman değiştiğinde üst katmanın kırılmasını önler.",
    vibecodingWarning:
      "Yapay zeka erken ve yanlış soyutlamalar (premature/leaky abstraction) üreterek kodu okunmaz hale getirebilir. Soyutlamanın en az iki gerçek kullanım senaryosuna hizmet ettiğini kontrol et.",
    realWorldLink: "Depolama sürücüsü arayüzü (S3 / yerel disk) veya ödeme sağlayıcı katmanı.",
  },
  {
    id: "oop-polymorphism",
    title: "Polymorphism",
    parentId: "prog-oop",
    category: "programming",
    level: 3,
    status: "planned",
    summary:
      "Farklı türdeki nesnelerin aynı ortak arayüz üzerinden kendi özgün davranışlarını sergileyebilmesidir. Uzun `if/else` veya `switch` blokları yerine genişletilebilir mimariler kurmayı sağlar.",
    vibecodingWarning:
      "AI bazen polimorfizm kullanmak yerine tip kontrolü (`instanceof` / `typeof`) zincirleri yazar veya Liskov yerine geçme ilkesini bozan alt sınıflar üretir. Ortak sözleşmenin tüm alt türlerde tutarlı çalıştığını doğrula.",
    realWorldLink: "Bildirim kanalları (Email, SMS, Push) için ortak gönderim arayüzü.",
  },
  {
    id: "oop-inheritance",
    title: "Inheritance",
    parentId: "prog-oop",
    category: "programming",
    level: 3,
    status: "planned",
    summary:
      "Bir sınıfın başka bir sınıfın özelliklerini ve davranışlarını devralarak ortak kodu paylaşmasıdır. Güçlü bir mekanizmadır ancak yanlış kullanıldığında sıkı bağlı (tightly coupled) hiyerarşiler üretir.",
    vibecodingWarning:
      "LLM'ler sıkça 'composition over inheritance' ilkesini unutup 3-4 katmanlı kırılgan miras zincirleri kurar. Gerçek bir 'is-a' ilişkisi yoksa kalıtım yerine bileşim (composition) tercih et.",
    realWorldLink: "Özel hata sınıfları (`AppError` -> `ValidationError`).",
  },

  {
    id: "prog-problem-solving",
    title: "Problem Solving",
    parentId: "programming",
    category: "programming",
    level: 2,
    status: "planned",
    summary:
      "Karmaşık mühendislik problemlerini parçalara ayırma, uygun veri yapılarını seçme ve verimli algoritmalarla çözme disiplinidir. Ölçek büyüdüğünde sistemin ayakta kalıp kalmayacağını doğrudan belirler.",
    vibecodingWarning:
      "Yapay zeka küçük örnek girdilerde çalışan kaba kuvvet (brute-force) çözümleri sorunsuz gibi sunar. Büyük veri, boş girdi, tek eleman ve aşırı uç (edge) senaryoları her zaman test et.",
    realWorldLink: "Graf gezintisi, önbellekleme stratejileri ve arama filtreleme.",
  },
  {
    id: "ps-data-structures",
    title: "Data Structures",
    parentId: "prog-problem-solving",
    category: "programming",
    level: 3,
    status: "planned",
    summary:
      "Verilerin bellekte nasıl düzenleneceğini ve erişileceğini tanımlayan yapılardır (Array, Hash Map, Linked List, Tree, Graph, Heap). Doğru veri yapısı seçimi karmaşık bir algoritmayı birkaç satıra indirebilir.",
    vibecodingWarning:
      "AI sıkça `O(1)` lookup gereken yerde dizi içinde `.find()` / `.includes()` kullanarak gereksiz `O(n²)` döngüler oluşturur. Arama, ekleme ve silme sıklıklarına göre `Map`/`Set`/Tree kullanımını gözden geçir.",
    realWorldLink: "DevTree hiyerarşisini düz diziden ağaç/graf yapısına dönüştürmek.",
  },
  {
    id: "ps-algorithms",
    title: "Algorithms",
    parentId: "prog-problem-solving",
    category: "programming",
    level: 3,
    status: "planned",
    summary:
      "Bir problemi sonlu ve deterministik adımlarla çözen yöntemlerdir (arama, sıralama, BFS/DFS, dinamik programlama, açgözlü yaklaşımlar). Doğruluk kadar bellek ve işlemci verimliliğini de hedefler.",
    vibecodingWarning:
      "Yapay zeka özyinelemeli (recursive) çözümlerde taban koşulunu (base case) eksik bırakabilir veya derin ağaçlarda stack overflow riskini unutabilir. Döngü sonlanma koşullarını ve sınır indekslerini elle doğrula.",
    realWorldLink: "Ağaç yerleşim algoritmaları (layout), en kısa yol ve arama önerileri.",
  },
  {
    id: "ps-big-o",
    title: "Time & Space Complexity (Big O)",
    parentId: "prog-problem-solving",
    category: "programming",
    level: 3,
    status: "planned",
    summary:
      "Girdi boyutu büyüdükçe bir algoritmanın çalışma süresinin ve bellek tüketiminin nasıl ölçeklendiğini ifade eden asimptotik analiz aracıdır. Performans darboğazlarını kod henüz üretime çıkmadan öngörmeyi sağlar.",
    vibecodingWarning:
      "AI bir çözümün karmaşıklığını açıklarken bazen yanlış Big O analizi yapar (örneğin döngü içindeki `sort` veya string birleştirme maliyetini gözden kaçırır). İç içe döngüleri ve gizli kütüphane maliyetlerini kendin hesapla.",
    realWorldLink: "Binlerce düğümlü graf render ve filtreleme performans analizi.",
  },

  // =========================================================================
  // B) COMPUTER SCIENCE
  // =========================================================================
  {
    id: "cs",
    title: "Computer Science",
    parentId: "root",
    category: "cs",
    level: 1,
    status: "planned",
    summary:
      "Yazılımın çalıştığı işletim sistemi, ağ, bellek, veritabanı ve dağıtık sistem temellerini inceleyen bilim dalıdır. Soyutlamalar bozulduğunda kök nedeni bulabilmek için bu katmanları bilmek şarttır.",
    vibecodingWarning:
      "Yapay zeka yüzeysel uygulama kodunu hızlı üretir ama darboğaz işletim sistemi, ağ gecikmesi veya veritabanı kilidine indiğinde rastgele yamalar önerir. Temel CS bilginle semptomu değil kök nedeni teşhis et.",
    realWorldLink: "Yüksek trafikli web servislerinin performans ve güvenilirlik analizi.",
  },
  {
    id: "cs-fundamentals",
    title: "Fundamentals",
    parentId: "cs",
    category: "cs",
    level: 2,
    status: "planned",
    summary:
      "Bir programın işlemcide, bellekte ve ağ üzerinde gerçekte nasıl yürüdüğünü açıklayan çekirdek bilgisayar bilimi kavramlarıdır. Hata ayıklama ve performans optimizasyonunun temelini oluşturur.",
    vibecodingWarning:
      "AI kod üretirken varsayılan olarak sınırsız bellek, sıfır ağ gecikmesi ve tek iş parçacıklı ideal bir dünya varsayar. Eşzamanlılık (concurrency), zaman aşımı ve kaynak sızıntılarını mutlaka kontrol et.",
    realWorldLink: "Sunucu kaynak tüketimi profilleme ve ağ hata ayıklama.",
  },
  {
    id: "cs-os",
    title: "Operating Systems",
    parentId: "cs-fundamentals",
    category: "cs",
    level: 3,
    status: "planned",
    summary:
      "Donanım kaynaklarını (CPU, RAM, disk, I/O) süreçler (process) ve iş parçacıkları (thread) arasında güvenli biçimde paylaştıran sistem yazılımıdır. Zamanlama, dosya sistemleri ve senkronizasyon mekanizmalarını yönetir.",
    vibecodingWarning:
      "Yapay zeka çoklu iş parçacıklı kodlarda race condition, deadlock veya dosya tanıtıcısı (file descriptor) sızıntısı oluşturabilir. İşletim sistemi farklarını (Windows/Linux yol ayırıcıları, izinler, sinyaller) test et.",
    realWorldLink: "Arka plan worker süreçleri, sinyal yönetimi (SIGTERM) ve Linux servisleri.",
  },
  {
    id: "cs-networks",
    title: "Computer Networks",
    parentId: "cs-fundamentals",
    category: "cs",
    level: 3,
    status: "planned",
    summary:
      "Cihazların TCP/IP, DNS, HTTP/HTTPS ve WebSocket gibi protokoller üzerinden güvenilir veya hızlı veri alışverişi yapmasını sağlayan altyapıdır. Gecikme, paket kaybı ve bağlantı yaşam döngüsünü anlamak modern yazılımda kritiktir.",
    vibecodingWarning:
      "AI ağ çağrılarında timeout, retry/backoff ve kısmi başarısızlık (partial failure) senaryolarını çoğu zaman eklemez. HTTP durum kodlarını, DNS/TLS hatalarını ve bağlantı havuzlarını kontrol et.",
    realWorldLink: "REST/WebSocket istemcileri, reverse proxy ve CDN yapılandırması.",
  },
  {
    id: "cs-memory",
    title: "Memory Management (Stack / Heap)",
    parentId: "cs-fundamentals",
    category: "cs",
    level: 3,
    status: "planned",
    summary:
      "Verilerin hızlı ve yerel çağrı yığınında (Stack) mı yoksa dinamik ve uzun ömürlü alanda (Heap) mı saklandığını, nasıl ayrılıp temizlendiğini (manuel veya Garbage Collector) açıklar. Bellek modelini bilmek sızıntıları ve ani duraksamaları önler.",
    vibecodingWarning:
      "Yapay zeka JavaScript/Python gibi GC'li dillerde bile temizlenmeyen event listener, `setInterval` veya büyüyen global önbelleklerle memory leak yaratabilir. Component unmount ve kaynak temizleme bloklarını denetle.",
    realWorldLink: "React `useEffect` cleanup, büyük veri akışlarında stream kullanımı.",
  },

  {
    id: "cs-databases",
    title: "Databases",
    parentId: "cs",
    category: "cs",
    level: 2,
    status: "planned",
    summary:
      "Uygulama verisinin kalıcı, tutarlı ve hızlı sorgulanabilir biçimde saklanmasını sağlayan sistemlerdir. Veri modeli seçimi (ilişkisel veya NoSQL) ürünün gelecekteki esnekliğini belirler.",
    vibecodingWarning:
      "AI genellikle hızlı sonuç için normalizasyonu bozan, yabancı anahtar (foreign key) ve kısıtları (constraints) eksik şemalar önerir. Veri bütünlüğünü sadece uygulama koduna değil veritabanı kurallarına da emanet et.",
    realWorldLink: "PostgreSQL + Prisma/Drizzle veya Redis önbellek katmanı.",
  },
  {
    id: "db-relational",
    title: "Relational (SQL / PostgreSQL)",
    parentId: "cs-databases",
    category: "cs",
    level: 3,
    status: "planned",
    summary:
      "Verileri tablolar, satırlar ve ilişkiler halinde tutan, ACID garantisi ve güçlü sorgulama yeteneği sunan veritabanı modelidir. PostgreSQL, JSONB ve gelişmiş indeksleme desteğiyle çoğu proje için en güvenli varsayılandır.",
    vibecodingWarning:
      "Yapay zeka şema migrasyonlarında mevcut üretim verisini bozabilecek yıkıcı değişiklikler (`DROP COLUMN`, varsayılmayan `NOT NULL`) önerebilir. Migrasyon dosyalarını uygulamadan önce her zaman gözden geçir.",
    realWorldLink: "Kullanıcı, proje ve içerik ilişkilerini tutan PostgreSQL veritabanı.",
  },
  {
    id: "db-nosql",
    title: "NoSQL",
    parentId: "cs-databases",
    category: "cs",
    level: 3,
    status: "planned",
    summary:
      "Belge (MongoDB), anahtar-değer (Redis), sütun veya graf tabanlı esnek veri modellerini kapsar. Yüksek yazma hacmi, önbellekleme veya hiyerarşik/şemasız verilerde güçlü avantajlar sağlar.",
    vibecodingWarning:
      "AI ilişkisel olması gereken verileri (örneğin fatura-sipariş-stok) gereksiz yere NoSQL'e koyup karmaşık manuel join'ler yazabilir. Erişim desenlerini (access patterns) ve tutarlılık gereksinimini önceden doğrula.",
    realWorldLink: "Redis ile rate limiting, oturum ve API yanıt önbellekleme.",
  },
  {
    id: "db-indexing-tx",
    title: "Indexing & Transactions",
    parentId: "cs-databases",
    category: "cs",
    level: 3,
    status: "planned",
    summary:
      "İndeksler veri aramalarını milisaniyelere indirirken yazma maliyetini artırır; transaction'lar ise birden fazla işlemin ya hep birlikte başarılı olmasını ya da tamamen geri alınmasını (atomicity) sağlar.",
    vibecodingWarning:
      "Yapay zeka para transferi veya stok düşme gibi çok adımlı işlemleri transaction dışına yazarak veri tutarsızlığına yol açabilir. Kritik yazma akışlarında transaction sınırlarını ve sık filtrelenen kolonların indekslerini kontrol et.",
    realWorldLink: "Çok adımlı kayıt oluşturma, bileşik (composite) indeks optimizasyonu.",
  },

  {
    id: "cs-system-design",
    title: "System Design",
    parentId: "cs",
    category: "cs",
    level: 2,
    status: "planned",
    summary:
      "Bir yazılım ürününü bileşenlerine ayırıp yüksek erişilebilirlik, düşük gecikme ve büyüme hedeflerine göre mimari olarak kurgulama pratiğidir. Her karar bir ödünleşim (trade-off) içerir.",
    vibecodingWarning:
      "LLM'ler basit bir MVP için bile Kafka, Kubernetes ve 6 mikroservis içeren aşırı mühendislik (over-engineering) mimarileri önerebilir. Mevcut trafik, ekip boyutu ve operasyonel maliyete uygun sadeliği koru.",
    realWorldLink: "Ölçeklenebilir API geçidi, kuyruk ve önbellek mimarisi.",
  },
  {
    id: "sd-scalability",
    title: "Scalability",
    parentId: "cs-system-design",
    category: "cs",
    level: 3,
    status: "planned",
    summary:
      "Artan kullanıcı ve veri yükünü performansı bozmadan karşılayabilme yeteneğidir. Dikey (daha güçlü makine) ve yatay (daha fazla sunucu + yük dengeleyici) ölçekleme ile önbellekleme stratejilerini içerir.",
    vibecodingWarning:
      "Yapay zeka sunucu belleğinde (`Map` veya yerel dosya) durum saklayan kodlar yazarak yatay ölçeklemeyi bozar. Birden fazla instance çalıştığında durumun (state) nasıl paylaşılacağını mutlaka kontrol et.",
    realWorldLink: "Stateless API sunucuları, CDN ve Redis paylaşımlı cache.",
  },
  {
    id: "sd-distributed",
    title: "Distributed Systems",
    parentId: "cs-system-design",
    category: "cs",
    level: 3,
    status: "planned",
    summary:
      "Birden fazla makinenin ağ üzerinden koordine olarak tek bir sistem gibi çalışmasını inceleyen alandır. Tutarlılık, erişilebilirlik, bölümleme toleransı (CAP), mesaj kuyrukları ve idempotency kavramlarını içerir.",
    vibecodingWarning:
      "AI ağ üzerinden gelen isteklerin tam olarak bir kez (exactly-once) ulaşacağını varsayar; oysa gerçekte tekrarlanan (duplicate) istekler olur. Kritik uç noktalarda idempotency anahtarlarını ve hata kurtarma akışlarını kontrol et.",
    realWorldLink: "Webhook işleyici kuyrukları ve arka plan iş (job) sistemleri.",
  },
  {
    id: "sd-api-design",
    title: "API Design (REST / GraphQL / Webhooks)",
    parentId: "cs-system-design",
    category: "cs",
    level: 3,
    status: "planned",
    summary:
      "Servislerin ve istemcilerin birbiriyle haberleşme sözleşmelerini tasarlama disiplinidir. Tutarlı kaynak adlandırma, sürümleme, sayfalama, hata formatı ve olay tabanlı webhook güvenliğini kapsar.",
    vibecodingWarning:
      "Yapay zeka aynı projede farklı hata şemaları, tutarsız HTTP metotları veya sınırsız kayıt döndüren (`pagination` olmayan) uç noktalar üretebilir. Sözleşmeyi (contract), durum kodlarını ve webhook imza doğrulamasını kontrol et.",
    realWorldLink: "Next.js Route Handlers, tip güvenli REST/tRPC API'leri ve Stripe webhookları.",
  },

  // =========================================================================
  // C) SOFTWARE DEVELOPMENT
  // =========================================================================
  {
    id: "development",
    title: "Software Development",
    parentId: "root",
    category: "development",
    level: 1,
    status: "planned",
    summary:
      "Kodun ilk yazıldığı günden yıllar sonraki bakım sürecine kadar kaliteli, anlaşılır ve güvenilir kalmasını sağlayan mühendislik alışkanlıklarıdır. Mimari, kod kalitesi ve test disiplinini birleştirir.",
    vibecodingWarning:
      "Hızlı vibecoding oturumlarında teknik borç katlanarak büyür ve birkaç özellik sonra kod tabanı dokunulamaz hale gelir. Her iterasyon sonunda küçük bir mimari ve temizlik denetimi yap.",
    realWorldLink: "Modüler bileşen yapısı, otomatik testler ve temiz PR geçmişi.",
  },
  {
    id: "dev-architecture",
    title: "Design & Architecture",
    parentId: "development",
    category: "development",
    level: 2,
    status: "planned",
    summary:
      "Sistemin sorumluluklarını modüllere ayırma ve değişime dirençli değil, değişime açık bir yapı kurma sanatıdır. İyi mimari yeni özellik ekleme maliyetini zamanla sabit tutar.",
    vibecodingWarning:
      "Yapay zeka her yeni özelliği mevcut en büyük dosyanın içine ekleyerek 'God Component' veya 'God Service' üretmeye eğilimlidir. Sorumluluk sınırlarını prompt aşamasında sen belirle.",
    realWorldLink: "Veri katmanı, iş mantığı ve UI bileşenlerinin net ayrımı.",
  },
  {
    id: "arch-solid",
    title: "SOLID Principles",
    parentId: "dev-architecture",
    category: "development",
    level: 3,
    status: "planned",
    summary:
      "Tek Sorumluluk, Açık/Kapalı, Liskov Yerine Geçme, Arayüz Ayrımı ve Bağımlılık Tersine Çevirme ilkelerinden oluşan 5 temel tasarım rehberidir. Esnek, test edilebilir ve düşük bağımlılıklı modüller kurmaya yardım eder.",
    vibecodingWarning:
      "AI SOLID'i ya tamamen yok sayıp her şeyi tek dosyaya yığar ya da körü körüne uygulayıp 10 satırlık iş için 5 ayrı arayüz ve fabrika sınıfı oluşturur. Pratik fayda sağlayan dengeyi koru.",
    realWorldLink: "Tek sorumluluklu React hook'ları ve bağımlılık enjeksiyonu.",
  },
  {
    id: "arch-patterns",
    title: "Design Patterns",
    parentId: "dev-architecture",
    category: "development",
    level: 3,
    status: "planned",
    summary:
      "Yazılım tasarımında sık tekrar eden problemlere kanıtlanmış, ortak bir dil sunan şablon çözümlerdir (Strategy, Observer, Adapter, Factory, Repository). Tekerleği yeniden icat etmeden anlaşılır yapılar kurmayı sağlar.",
    vibecodingWarning:
      "Yapay zeka desen isimlerini sever ve gereksiz yere Singleton (global durum tuzağı) veya karmaşık Abstract Factory önerebilir. Deseni etiket için değil gerçekten çözdüğü problem için kullan.",
    realWorldLink: "Adapter ile üçüncü parti API sarmalama, Strategy ile layout seçimi.",
  },
  {
    id: "arch-soc",
    title: "Separation of Concerns",
    parentId: "dev-architecture",
    category: "development",
    level: 3,
    status: "planned",
    summary:
      "Veri erişimi, iş kuralları ve sunum (UI) gibi farklı sorumlulukların ayrı katmanlarda tutulmasıdır. Bir katmandaki değişiklik diğer katmanları gereksiz yere etkilemez.",
    vibecodingWarning:
      "LLM'ler sıkça veritabanı sorgusunu, doğrulama mantığını ve JSX arayüzünü tek bir bileşende harmanlar. Veri modelini (`src/data`), saf mantığı (`src/lib`) ve görsel bileşenleri (`src/components`) net biçimde ayır.",
    realWorldLink: "DevTree veri şemasının React Flow görselleştirme katmanından ayrılması.",
  },

  {
    id: "dev-code-quality",
    title: "Code Quality",
    parentId: "development",
    category: "development",
    level: 2,
    status: "planned",
    summary:
      "Kodun yalnızca bilgisayar tarafından değil, 6 ay sonra başka bir mühendis (veya senin gelecekteki halin) tarafından da zahmetsizce okunabilmesi ve güvenle değiştirilebilmesidir.",
    vibecodingWarning:
      "Yapay zeka tekrar eden (copy-paste) bloklar, belirsiz değişken adları ve kullanılmayan import/kod artıkları bırakabilir. Diff'i incelemeden hiçbir üretimi kabul etme.",
    realWorldLink: "ESLint, Prettier, tip kontrolü ve düzenli kod gözden geçirme.",
  },
  {
    id: "cq-clean-code",
    title: "Clean Code",
    parentId: "dev-code-quality",
    category: "development",
    level: 3,
    status: "planned",
    summary:
      "Anlamlı isimlendirme, kısa ve tek iş yapan fonksiyonlar, gereksiz yorumlardan arınmış kendini açıklayan kod yazma yaklaşımıdır. Hata saklanma ihtimalini ciddi ölçüde azaltır.",
    vibecodingWarning:
      "AI sıkça kodu ne yaptığını birebir tekrar eden gürültülü yorumlarla doldurur (`// increment i by 1`) ama karmaşık iş kurallarının 'neden'ini açıklamaz. İsimlendirmeyi netleştir, gereksiz gürültüyü temizle.",
    realWorldLink: "Kendini anlatan tip tanımları ve sade yardımcı fonksiyonlar.",
  },
  {
    id: "cq-debugging",
    title: "Debugging",
    parentId: "dev-code-quality",
    category: "development",
    level: 3,
    status: "planned",
    summary:
      "Bir hatanın kaynağını tahminle değil; hipotez kurma, izole etme, breakpoint, stack trace ve log inceleme yoluyla sistematik biçimde bulma becerisidir.",
    vibecodingWarning:
      "Yapay zekaya hata mesajını yapıştırdığında kök nedeni incelemek yerine rastgele deneme-yanılma yamaları (örneğin `setTimeout` veya ekstra `useEffect`) ekleyebilir. Önce hatayı kendin yeniden üret ve stack trace'i oku.",
    realWorldLink: "Kaynak haritaları (source maps), Network sekmesi ve adım adım debugger.",
  },
  {
    id: "cq-refactoring",
    title: "Refactoring",
    parentId: "dev-code-quality",
    category: "development",
    level: 3,
    status: "planned",
    summary:
      "Kodun dışarıdan gözlemlenen davranışını değiştirmeden iç yapısını daha temiz, modüler ve sürdürülebilir hale getirme sürecidir. Teknik borcu kontrollü biçimde eritmenin en sağlıklı yoludur.",
    vibecodingWarning:
      "AI'dan büyük bir dosyayı refaktör etmesini istediğinde fark ettirmeden uç durum (edge case) davranışlarını silebilir veya imzaları değiştirebilir. Refaktör öncesi ve sonrası test/build doğrulaması yap.",
    realWorldLink: "Büyük bir sayfa bileşenini odaklı alt bileşenlere bölmek.",
  },

  {
    id: "dev-testing",
    title: "Testing",
    parentId: "development",
    category: "development",
    level: 2,
    status: "planned",
    summary:
      "Yazılımın beklenen davranışı sergilediğini ve yeni değişikliklerin eski özellikleri bozmadığını (regression) otomatik olarak kanıtlama pratiğidir. Hızlı ve korkusuz dağıtımın güvencesidir.",
    vibecodingWarning:
      "Yapay zeka bazen yalnızca kendi yazdığı hatalı davranışı doğrulayan veya her şeyi mock'layıp gerçekte hiçbir şeyi test etmeyen yüzeysel testler yazar. Testin gerçekten başarısız olabildiğini doğrula.",
    realWorldLink: "Vitest / Jest birim testleri ve Playwright uçtan uca akış testleri.",
  },
  {
    id: "test-unit",
    title: "Unit Testing",
    parentId: "dev-testing",
    category: "development",
    level: 3,
    status: "planned",
    summary:
      "Tek bir fonksiyonu, sınıfı veya saf mantık birimini dış bağımlılıklardan izole ederek hızlı biçimde doğrulayan testlerdir. Sınır değerleri ve hata durumlarını yakalamak için idealdir.",
    vibecodingWarning:
      "AI yalnızca 'happy path' (her şeyin yolunda gittiği) senaryoları test edip `null`, boş dizi, negatif sayı veya hatalı formatları atlar. Kırıcı kenar durumlarını listeye kendin ekle.",
    realWorldLink: "DevTree veri doğrulama ve filtreleme fonksiyonlarının birim testleri.",
  },
  {
    id: "test-integration",
    title: "Integration Testing",
    parentId: "dev-testing",
    category: "development",
    level: 3,
    status: "planned",
    summary:
      "Birden fazla modülün (örneğin API katmanı + veritabanı veya bileşen + state yöneticisi) birlikte uyumlu çalıştığını doğrulayan testlerdir. Arayüz sözleşmelerindeki kopuklukları yakalar.",
    vibecodingWarning:
      "Yapay zeka entegrasyon testlerinde veritabanını veya HTTP katmanını aşırı mock'layarak testi birim testine çevirebilir. Gerçek şema, gerçek serileştirme ve hata yanıtlarının test edildiğinden emin ol.",
    realWorldLink: "Route Handler + test veritabanı ile uç nokta entegrasyon testleri.",
  },
  {
    id: "test-e2e",
    title: "End-to-End (E2E) Testing",
    parentId: "dev-testing",
    category: "development",
    level: 3,
    status: "planned",
    summary:
      "Gerçek bir kullanıcının tarayıcıdaki tüm yolculuğunu (tıklama, form doldurma, yönlendirme, veri kalıcılığı) baştan sona simüle eden testlerdir. Kritik iş akışlarının üretimde kırılmadığını garanti eder.",
    vibecodingWarning:
      "AI kırılgan CSS seçicileri (`.div > span:nth-child(3)`) ve sabit bekleme süreleri (`waitForTimeout(3000)`) kullanarak flaky testler yazar. Erişilebilir rol/etiket seçicileri (`getByRole`) ve durum beklemeleri kullan.",
    realWorldLink: "Playwright ile giriş, filtreleme ve detay paneli E2E doğrulaması.",
  },

  // =========================================================================
  // D) WEB & FRONTEND ARCHITECTURE
  // =========================================================================
  {
    id: "web",
    title: "Web & Frontend Architecture",
    parentId: "root",
    category: "web",
    level: 1,
    status: "planned",
    summary:
      "Tarayıcıda çalışan kullanıcı arayüzlerinin erişilebilir, hızlı, SEO uyumlu ve sürdürülebilir biçimde kurgulanmasıdır. HTML/CSS temellerinden modern React/Next.js render stratejilerine kadar uzanır.",
    vibecodingWarning:
      "Yapay zeka görsel olarak parlak ama erişilebilirliği zayıf, mobil görünümü bozuk veya gereksiz istemci JS yükü taşıyan arayüzler üretebilir. Farklı ekran boyutlarında ve klavye ile gezinmeyi mutlaka test et.",
    realWorldLink: "Kişisel portföy sitesi ve DevTree etkileşimli kavram haritası.",
  },
  {
    id: "web-core",
    title: "Core Web",
    parentId: "web",
    category: "web",
    level: 2,
    status: "planned",
    summary:
      "Tüm frontend framework'lerinin üzerinde yükseldiği temel tarayıcı teknolojileridir (HTML, CSS ve DevTools). Framework'ler değişir, ancak bu üç temel katman kalıcıdır.",
    vibecodingWarning:
      "AI bazen tarayıcının yerleşik HTML/CSS özellikleriyle 2 satırda çözülebilecek işleri karmaşık JavaScript state'leri ile çözmeye çalışır. Önce yerel web platformu çözümünü düşün.",
    realWorldLink: "Semantik sayfa iskeleti, responsive Tailwind düzeni ve DevTools profilleme.",
  },
  {
    id: "web-html",
    title: "HTML5 / Semantic Web",
    parentId: "web-core",
    category: "web",
    level: 3,
    status: "planned",
    summary:
      "İçeriğin yalnızca görünümünü değil anlamını da ifade eden (`<main>`, `<nav>`, `<article>`, `<button>`) belge yapısıdır. Ekran okuyucular, klavye erişimi ve arama motorları için vazgeçilmezdir.",
    vibecodingWarning:
      "Yapay zeka tıklanabilir öğeleri `<button>` veya `<a>` yerine `<div onClick={...}>` ile yazmaya çok meyillidir. Başlık hiyerarşisini (`h1`-`h6`), form etiketlerini ve `aria-*` niteliklerini kontrol et.",
    realWorldLink: "Erişilebilir navigasyon, klavye dostu modal ve semantik portföy yapısı.",
  },
  {
    id: "web-css",
    title: "CSS / Tailwind",
    parentId: "web-core",
    category: "web",
    level: 3,
    status: "planned",
    summary:
      "Sayfanın yerleşim (Flexbox, Grid), tipografi, renk kontrastı ve hareket sistemini tanımlayan stil katmanıdır. Tailwind CSS, tutarlı tasarım token'larıyla hızlı ve ölçeklenebilir stil geliştirme sunar.",
    vibecodingWarning:
      "AI bazen çakışan Tailwind sınıfları, gereksiz `z-[9999]` değerleri veya taşmaya (horizontal overflow) yol açan sabit piksel genişlikleri üretir. Kontrast oranlarını ve responsive kırılım noktalarını tarayıcıda doğrula.",
    realWorldLink: "Gece mürekkebi stüdyo teması, radial glow ve yüksek kontrastlı tasarım sistemi.",
  },
  {
    id: "web-devtools",
    title: "Browser DevTools (F12)",
    parentId: "web-core",
    category: "web",
    level: 3,
    status: "planned",
    summary:
      "Tarayıcı içinde DOM, CSS hesaplamaları, ağ istekleri, konsol hataları, performans alev grafikleri ve bellek kullanımını gerçek zamanlı inceleme aracıdır. Frontend hata ayıklamasının stetoskopudur.",
    vibecodingWarning:
      "AI'ya yalnızca 'sayfa bozuk' demek yerine DevTools Console ve Network sekmesindeki gerçek hatayı, durum kodunu ve yüklenen payload'u inceleyip paylaş. Aksi halde AI karanlıkta tahmin yürütür.",
    realWorldLink: "Hydration uyarısı ayıklama, ağ şelalesi (waterfall) ve FPS kontrolü.",
  },

  {
    id: "web-rendering",
    title: "Rendering & Routing",
    parentId: "web",
    category: "web",
    level: 2,
    status: "planned",
    summary:
      "HTML ve verinin nerede (istemci, sunucu veya derleme zamanı) üretileceğini ve sayfalar arası geçişin nasıl yönetileceğini belirler. İlk yükleme hızı, SEO ve sunucu maliyeti arasında doğrudan denge kurar.",
    vibecodingWarning:
      "Yapay zeka Next.js projelerinde neredeyse her dosyanın tepesine `'use client'` ekleyerek sunucu bileşenlerinin avantajını sıfırlayabilir. Sadece etkileşim gereken en alt yaprak bileşenleri client yap.",
    realWorldLink: "Next.js App Router sayfa mimarisi ve hibrit render kurgusu.",
  },
  {
    id: "web-csr",
    title: "CSR",
    parentId: "web-rendering",
    category: "web",
    level: 3,
    status: "planned",
    summary:
      "Client-Side Rendering, arayüzün tarayıcıda JavaScript tarafından oluşturulmasıdır. Yoğun etkileşimli tuval (canvas), dashboard ve zengin uygulama içi araçlar için idealdir.",
    vibecodingWarning:
      "AI istemci bileşenlerinde `window` veya `document` nesnelerine kontrolsüz erişip Next.js ön-render sırasında `ReferenceError` üretebilir. Ayrıca büyük JS paketlerinin ilk açılışı geciktirmemesine dikkat et.",
    realWorldLink: "React Flow tabanlı DevTree etkileşimli 2D kavram tuvali.",
  },
  {
    id: "web-ssr",
    title: "SSR",
    parentId: "web-rendering",
    category: "web",
    level: 3,
    status: "planned",
    summary:
      "Server-Side Rendering, her istekte HTML'in sunucuda üretilip tarayıcıya hazır gönderilmesidir. Kişiselleştirilmiş veya sık değişen içeriklerde hem hızlı ilk görünüm hem güçlü SEO sağlar.",
    vibecodingWarning:
      "Yapay zeka sunucu ve istemci arasında farklı değer üreten (`Date.now()`, `Math.random()`, tarayıcı locale'i) ifadelerle hydration mismatch hatası oluşturabilir. Sunucu tarafında hassas verilerin client prop'una sızmadığını kontrol et.",
    realWorldLink: "Kullanıcı oturumuna göre kişiselleştirilmiş dinamik sayfalar.",
  },
  {
    id: "web-ssg",
    title: "SSG",
    parentId: "web-rendering",
    category: "web",
    level: 3,
    status: "planned",
    summary:
      "Static Site Generation, sayfaların build aşamasında önceden HTML olarak üretilip CDN üzerinden anında sunulmasıdır. Dokümantasyon, blog ve portföy sayfaları için en düşük gecikme ve maliyeti verir.",
    vibecodingWarning:
      "AI statik sayfalarda dinamik cookie/header okuyarak sayfanın fark edilmeden dinamik render'a düşmesine sebep olabilir. Build çıktısında rotanın gerçekten statik (`○`) olarak üretildiğini kontrol et.",
    realWorldLink: "Portföy ana sayfası, proje tanıtım sayfaları ve teknik yazılar.",
  },
  {
    id: "web-app-router",
    title: "App Router",
    parentId: "web-rendering",
    category: "web",
    level: 3,
    status: "planned",
    summary:
      "Next.js'in React Server Components, iç içe layout'lar, streaming Suspense ve dosya tabanlı yönlendirme üzerine kurulu modern yönlendirme mimarisidir. Sunucu-istemci sınırını bileşen düzeyinde yönetir.",
    vibecodingWarning:
      "Yapay zeka eski Pages Router alışkanlıklarını (`getServerSideProps`, `next/router`) App Router koduna karıştırabilir veya Next.js 15'teki async `params`/`searchParams` değişikliğini unutabilir. `next/navigation` ve sürüm uyumluluğunu doğrula.",
    realWorldLink: "`src/app/projects/devtree/page.tsx` ve paylaşılan kök `layout.tsx`.",
  },

  {
    id: "web-performance",
    title: "Performance & Reach",
    parentId: "web",
    category: "web",
    level: 2,
    status: "planned",
    summary:
      "Uygulamanın yalnızca çalışması değil; akıcı hissettirmesi, kullanıcı tarafından bulunabilmesi ve düşük donanımlı cihazlarda bile tutarlı yanıt vermesi için gereken optimizasyon katmanıdır.",
    vibecodingWarning:
      "AI gereksiz yeniden render'lara (re-render), optimize edilmemiş görsellere ve büyük üçüncü parti paket import'larına dikkat etmez. Bundle boyutunu ve çalışma zamanı akıcılığını mutlaka ölç.",
    realWorldLink: "Lighthouse / Core Web Vitals denetimi ve meta etiket kurgusu.",
  },
  {
    id: "web-state",
    title: "State Management",
    parentId: "web-performance",
    category: "web",
    level: 3,
    status: "planned",
    summary:
      "Uygulama durumunun yerel bileşen state'i, URL parametreleri, sunucu önbelleği veya global store arasında doğru konumlandırılmasıdır. Gereksiz state kopyalamak tutarsızlık ve performans kaybı yaratır.",
    vibecodingWarning:
      "Yapay zeka türetilebilecek değerleri (`filteredList`, `selectedCount`) ayrı `useState` + `useEffect` zincirleriyle senkronize etmeye çalışır. Türetilebilir veriyi render sırasında hesapla, URL'de tutulması gereken filtreleri URL'de tut.",
    realWorldLink: "DevTree'de seçili düğüm, arama filtresi ve açık dalların yönetimi.",
  },
  {
    id: "web-seo",
    title: "SEO & Metadata",
    parentId: "web-performance",
    category: "web",
    level: 3,
    status: "planned",
    summary:
      "Arama motorlarının ve sosyal medya paylaşımlarının sayfayı doğru anlaması için başlık, açıklama, Open Graph, canonical URL ve yapısal veri (JSON-LD) kurgusudur.",
    vibecodingWarning:
      "AI sayfa bazlı benzersiz `metadata` export'larını unutur veya sosyal paylaşım kartları için kırık göreli görsel yolları yazar. Her rotanın başlık, açıklama ve OG etiketlerini doğrula.",
    realWorldLink: "Next.js Metadata API ile portföy ve proje sayfalarının indekslenmesi.",
  },
  {
    id: "web-cwv",
    title: "Core Web Vitals",
    parentId: "web-performance",
    category: "web",
    level: 3,
    status: "planned",
    summary:
      "Gerçek kullanıcı deneyimini ölçen temel performans metrikleridir: LCP (en büyük içeriğin yüklenmesi), INP (etkileşim yanıt süresi) ve CLS (düzen kayması).",
    vibecodingWarning:
      "Yapay zeka boyutsuz `<img>` etiketleri veya sonradan açılan banner'larla yüksek CLS yaratabilir, ağır animasyonları `top/left` ile yazıp jank oluşturabilir. Animasyonlarda `transform/opacity`, görsellerde `next/image` kullan.",
    realWorldLink: "Font yükleme (`next/font`), görsel boyutlandırma ve düşük INP tuval etkileşimi.",
  },

  // =========================================================================
  // E) SECURITY
  // =========================================================================
  {
    id: "security",
    title: "Security",
    parentId: "root",
    category: "security",
    level: 1,
    status: "planned",
    summary:
      "Kullanıcı verisini, sistem bütünlüğünü ve altyapı kaynaklarını yetkisiz erişim ile kötü niyetli girdilere karşı koruma disiplinidir. Güvenlik sonradan eklenen bir özellik değil, tasarımın parçasıdır.",
    vibecodingWarning:
      "Vibecoding'in en tehlikeli kör noktası güvenliktir: AI 'çalışsın diye' auth kontrolünü atlayabilir, CORS'u `*` açabilir veya gizli anahtarları istemci koduna sızdırabilir. Güvenlik sınırlarını asla AI varsayılanına bırakma.",
    realWorldLink: "Yetkilendirme katmanı, gizli anahtar yönetimi ve OWASP temel kontrolleri.",
  },
  {
    id: "sec-access-control",
    title: "Access Control",
    parentId: "security",
    category: "security",
    level: 2,
    status: "planned",
    summary:
      "Sisteme kimin girdiğini doğrulama ve o kimliğin hangi kaynak üzerinde hangi işlemi yapabileceğini en az yetki ilkesiyle (least privilege) sınırlandırma mekanizmasıdır.",
    vibecodingWarning:
      "Yapay zeka yalnızca UI'da bir butonu gizleyerek yetkilendirme yaptığını sanabilir; oysa API uç noktası hala herkese açıktır. Her veri okuma ve yazma işleminde sunucu tarafı yetki kontrolünü doğrula.",
    realWorldLink: "Rol tabanlı erişim (RBAC) ve çok kiracılı (multi-tenant) veri izolasyonu.",
  },
  {
    id: "sec-auth",
    title: "Authentication vs. Authorization",
    parentId: "sec-access-control",
    category: "security",
    level: 3,
    status: "planned",
    summary:
      "Authentication 'Sen kimsin?' sorusunu (giriş/kimlik doğrulama), Authorization ise 'Buna yetkin var mı?' sorusunu (erişim izni) yanıtlar. Giriş yapmış olmak başka bir kullanıcının kaydına erişebilmek anlamına gelmez.",
    vibecodingWarning:
      "AI oturum kontrolü (`if (!user) return 401`) ekler ama kaydın o kullanıcıya ait olup olmadığını (`record.userId === user.id`) kontrol etmeyip IDOR açığı bırakır. Sahiplik ve rol denetimini her endpoint'te doğrula.",
    realWorldLink: "Kullanıcı profili düzenleme ve admin paneli erişim kontrolleri.",
  },
  {
    id: "sec-rls",
    title: "Row Level Security (RLS)",
    parentId: "sec-access-control",
    category: "security",
    level: 3,
    status: "planned",
    summary:
      "Veritabanı seviyesinde (örneğin PostgreSQL / Supabase) her satıra kimlerin erişebileceğini doğrudan politika (policy) kurallarıyla zorunlu kılan güvenlik katmanıdır. Uygulama katmanında bir filtre unutulsa bile veriyi korur.",
    vibecodingWarning:
      "Yapay zeka geliştirme sırasında hata almamak için RLS'yi kapatmayı veya `USING (true)` gibi herkese açık politikalar yazmayı önerebilir. Tüm tablolar için RLS'nin aktif ve politikaların dar kapsamlı olduğunu denetle.",
    realWorldLink: "Supabase / PostgreSQL kullanıcıya özel notlar ve proje verileri.",
  },
  {
    id: "sec-session-jwt",
    title: "Session & JWT",
    parentId: "sec-access-control",
    category: "security",
    level: 3,
    status: "planned",
    summary:
      "Sunucu taraflı oturum (Session) kimlik durumunu merkezi olarak saklayıp anında iptal edilebilirken, JWT imzalı ve kendi kendine yeten (stateless) bir belirteç taşır. İkisi arasında iptal kolaylığı ve ölçekleme ödünleşimi vardır.",
    vibecodingWarning:
      "AI sıkça JWT'yi `localStorage` içine kaydedip XSS saldırılarına açık bırakır veya imza/süre (`exp`) doğrulamasını eksik yapar. Mümkünse `HttpOnly`, `Secure`, `SameSite` çerezleri ve kısa ömürlü token'lar kullan.",
    realWorldLink: "NextAuth / Better Auth veya HttpOnly cookie tabanlı oturum akışı.",
  },

  {
    id: "sec-secrets",
    title: "Secrets & Safety",
    parentId: "security",
    category: "security",
    level: 2,
    status: "planned",
    summary:
      "API anahtarları, veritabanı parolaları ve aktarım kanallarının (TLS/CORS) güvenli yapılandırılmasıdır. Tek bir sızdırılmış anahtar saniyeler içinde yetkisiz harcamaya veya veri ihlaline yol açabilir.",
    vibecodingWarning:
      "Yapay zeka hızlı deneme için anahtarları koda sabit (hardcode) yazabilir veya gizli bir anahtara `NEXT_PUBLIC_` öneki vererek tarayıcı paketine gömebilir. Client bundle'a giren her değişkeni mutlaka kontrol et.",
    realWorldLink: "`.env.local` + `.gitignore` disiplini ve Vercel ortam değişkenleri.",
  },
  {
    id: "sec-env-keys",
    title: "Environment Variables / API Keys",
    parentId: "sec-secrets",
    category: "security",
    level: 3,
    status: "planned",
    summary:
      "Gizli kimlik bilgilerini kaynak kodundan ayırıp çalışma ortamına (lokal `.env`, CI/CD, bulut paneli) taşıma yöntemidir. Anahtarların kapsamını daraltmak ve düzenli yenilemek (rotation) temel güvenlik kuralıdır.",
    vibecodingWarning:
      "AI `.env` dosyasını commit etmeye karşı uyarmaz ve bazen `NEXT_PUBLIC_OPENAI_API_KEY` gibi feci bir isimlendirme kullanır. Gizli anahtarlar yalnızca sunucu tarafında okunmalı ve asla Git geçmişine girmemelidir.",
    realWorldLink: "Sunucu Route Handler üzerinden güvenli OpenAI/Gemini API çağrısı.",
  },
  {
    id: "sec-https-cors",
    title: "HTTPS / TLS & CORS",
    parentId: "sec-secrets",
    category: "security",
    level: 3,
    status: "planned",
    summary:
      "HTTPS/TLS istemci ile sunucu arasındaki trafiği şifreleyip bütünlüğünü korurken, CORS tarayıcının hangi dış kökenlerden (origin) API yanıtı okuyabileceğini kısıtlar.",
    vibecodingWarning:
      "Yapay zeka bir CORS hatası gördüğünde refleks olarak `Access-Control-Allow-Origin: *` ve `credentials: true` önerir; bu hem güvensiz hem de tarayıcı standardına aykırıdır. İzinli origin listesini açıkça tanımla.",
    realWorldLink: "Özel alan adı TLS sertifikası ve kısıtlı API CORS başlıkları.",
  },

  {
    id: "sec-vulnerabilities",
    title: "Vulnerabilities",
    parentId: "security",
    category: "security",
    level: 2,
    status: "planned",
    summary:
      "Web ve backend uygulamalarında en sık istismar edilen güvenlik açıklarını (enjekte edilebilir girdiler, tarayıcı betik saldırıları) tanıma ve kaynağında engelleme bilgisidir.",
    vibecodingWarning:
      "AI kullanıcı girdisini doğrudan SQL sorgusuna, HTML içine veya shell komutuna birleştiren klasik güvenlik açıklarını fark etmeden üretebilir. Dışarıdan gelen her veriyi varsayılan olarak güvensiz kabul et.",
    realWorldLink: "Zod doğrulama şemaları, parametreli sorgular ve güvenli HTML render.",
  },
  {
    id: "sec-sqli",
    title: "SQL Injection",
    parentId: "sec-vulnerabilities",
    category: "security",
    level: 3,
    status: "planned",
    summary:
      "Kullanıcı girdisinin SQL sorgu metnine doğrudan eklenmesiyle saldırganın veritabanında yetkisiz sorgular çalıştırabilmesi açığıdır. Parametreli sorgular (prepared statements) ve güvenli ORM kullanımıyla kesin olarak önlenir.",
    vibecodingWarning:
      "Yapay zeka dinamik sıralama veya arama yaparken `` `SELECT * FROM users WHERE name = '${q}'` `` şeklinde string interpolasyonu yapabilir. Ham SQL yazıldığında her zaman parametreli yer tutucular (`$1`, `?`) kullan.",
    realWorldLink: "Parametreli PostgreSQL sorguları ve Prisma/Drizzle query builder.",
  },
  {
    id: "sec-xss-csrf",
    title: "XSS & CSRF",
    parentId: "sec-vulnerabilities",
    category: "security",
    level: 3,
    status: "planned",
    summary:
      "XSS, saldırganın sayfa içine zararlı JavaScript enjekte etmesidir; CSRF ise kullanıcının açık oturumunu kullanarak onun haberi olmadan başka bir siteden yetkili istek göndermesidir.",
    vibecodingWarning:
      "AI Markdown veya zengin metin gösterirken temizlemeden (sanitize etmeden) `dangerouslySetInnerHTML` kullanabilir. HTML çıktısını DOMPurify ile temizle, çerezlerde `SameSite` ve durum değiştiren formlarda CSRF koruması kullan.",
    realWorldLink: "Güvenli Markdown render, CSP başlıkları ve SameSite cookie politikası.",
  },
  {
    id: "sec-input-validation",
    title: "Input Validation",
    parentId: "sec-vulnerabilities",
    category: "security",
    level: 3,
    status: "planned",
    summary:
      "Formlardan, URL parametrelerinden ve API gövdelerinden gelen her verinin beklenen tip, uzunluk ve format kurallarına uygunluğunu sunucu tarafında şema ile doğrulamaktır.",
    vibecodingWarning:
      "Yapay zeka yalnızca istemci tarafında HTML `required` veya basit `if` kontrolleri koyup sunucu doğrulamasını atlayabilir; oysa istemci kolayca aşılır. Sunucu sınırında mutlaka Zod gibi bir şema doğrulayıcı kullan.",
    realWorldLink: "Next.js Server Actions ve API uç noktalarında Zod şema doğrulaması.",
  },

  // =========================================================================
  // F) AI & MODERN ENGINEERING
  // =========================================================================
  {
    id: "ai",
    title: "AI & Modern Engineering",
    parentId: "root",
    category: "ai",
    level: 1,
    status: "planned",
    summary:
      "Büyük dil modellerini (LLM) güvenilir yazılım ürünlerine entegre etme ve yapay zeka destekli geliştirme süreçlerini mühendislik disipliniyle yönetme alanıdır. 'Prompt atıp şansa bırakmak' yerine ölçülebilir sistemler kurmayı hedefler.",
    vibecodingWarning:
      "Yapay zeka kendi ekosistemi hakkında bile hızla eskiyen SDK sürümleri ve var olmayan model adları üretebilir. Güncel resmi dokümantasyonu, maliyet limitlerini ve çıktı doğrulamasını her zaman sen yönet.",
    realWorldLink: "LLM destekli geliştirici araçları, RAG arama ve ajan iş akışları.",
  },
  {
    id: "ai-llm-integration",
    title: "LLM Integration",
    parentId: "ai",
    category: "ai",
    level: 2,
    status: "planned",
    summary:
      "Dil modellerinin uygulama arka ucuna akış (streaming), şemaya bağlı yapısal çıktı ve maliyet/hız limitleriyle güvenli biçimde bağlanmasıdır.",
    vibecodingWarning:
      "AI sıkça istemciye ham hata mesajı dönen, timeout içermeyen veya sonsuz yeniden deneme döngüsüne giren LLM çağrıları yazar. Fallback, rate limit ve maliyet sınırlarını kod seviyesinde zorunlu kıl.",
    realWorldLink: "Vercel AI SDK / Gemini SDK ile canlı akışlı sohbet ve veri çıkarımı.",
  },
  {
    id: "ai-api-streaming",
    title: "API Calling & Streaming",
    parentId: "ai-llm-integration",
    category: "ai",
    level: 3,
    status: "planned",
    summary:
      "LLM yanıtlarının tamamını beklemek yerine Server-Sent Events (SSE) veya Web Streams ile parça parça kullanıcıya aktarılmasıdır. Algılanan gecikmeyi (TTFT) dramatik biçimde düşürür.",
    vibecodingWarning:
      "Yapay zeka stream iptali (`AbortController`) ve yarım kalan bağlantılarda kaynak temizliğini sıklıkla unutur. Kullanıcı sayfadan ayrıldığında arka plan isteğinin iptal edildiğini doğrula.",
    realWorldLink: "Gerçek zamanlı token akışı gösteren AI asistan arayüzü.",
  },
  {
    id: "ai-structured-outputs",
    title: "Structured Outputs",
    parentId: "ai-llm-integration",
    category: "ai",
    level: 3,
    status: "planned",
    summary:
      "Modelden serbest metin yerine belirli bir JSON Schema / Zod şemasına kesin olarak uyan veri üretmesini istemektir. LLM çıktısını deterministik uygulama mantığına güvenle bağlamanın temel yoludur.",
    vibecodingWarning:
      "AI bazen sadece prompt'a 'JSON döndür' yazıp `JSON.parse()` ile yetinir; model etrafına markdown blokları koyduğunda uygulama çöker. Sağlayıcının yerel structured output özelliğini kullan ve çıktıyı Zod ile doğrula.",
    realWorldLink: "Doğal dilden tip güvenli kavram düğümü veya filtre nesnesi üretimi.",
  },
  {
    id: "ai-token-cost",
    title: "Token & Cost Management",
    parentId: "ai-llm-integration",
    category: "ai",
    level: 3,
    status: "planned",
    summary:
      "Girdi/çıktı token sayılarının, bağlam penceresi (context window) kullanımının ve model seçiminin gecikme ile fatura üzerindeki etkisini kontrol altında tutmaktır. Önbellekleme ve görev bazlı model yönlendirmeyi kapsar.",
    vibecodingWarning:
      "Yapay zeka her istekte tüm sohbet geçmişini veya devasa dosya içeriklerini kısıtsız biçimde modele gönderip maliyeti patlatabilir. `maxTokens`, bağlam kırpma ve kullanıcı başına kota sınırlarını mutlaka ekle.",
    realWorldLink: "Basit sınıflandırmada hızlı/ucuz model, karmaşık analizde güçlü model yönlendirmesi.",
  },

  {
    id: "ai-context-arch",
    title: "Context Architecture",
    parentId: "ai",
    category: "ai",
    level: 2,
    status: "planned",
    summary:
      "Modelin doğru karar verebilmesi için ona doğru zamanda, doğru miktarda ve doğrulanmış bilgiyi sağlama mimarisidir. Prompt tasarımından vektör aramaya ve çok adımlı ajanlara kadar uzanır.",
    vibecodingWarning:
      "AI bağlamı gereksiz metinle doldurduğunda model önemli talimatları unutur ('lost in the middle'). Bağlamı kısa, yapılandırılmış ve doğrudan göreve odaklı tut.",
    realWorldLink: "Doküman tabanlı soru-cevap (RAG) ve araç çağıran otonom iş akışları.",
  },
  {
    id: "ai-prompt-eng",
    title: "Prompt Engineering",
    parentId: "ai-context-arch",
    category: "ai",
    level: 3,
    status: "planned",
    summary:
      "Sistem talimatları, kısıtlar, az örnekli (few-shot) gösterimler ve net çıktı biçimleriyle modelin davranışını öngörülebilir hale getirme disiplinidir. Kod gibi sürümlemeli ve test edilmelidir.",
    vibecodingWarning:
      "Kullanıcı girdisini doğrudan sistem prompt'una eklemek prompt injection saldırılarına kapı açar. Sistem talimatlarını kullanıcı verisinden net sınırlarla ayır ve tek bir örneğe bakıp prompt'un 'mükemmel' olduğuna inanma.",
    realWorldLink: "Sürüm kontrollü sistem prompt şablonları ve değerlendirme (eval) setleri.",
  },
  {
    id: "ai-rag-vector",
    title: "RAG & Vector Databases",
    parentId: "ai-context-arch",
    category: "ai",
    level: 3,
    status: "planned",
    summary:
      "Retrieval-Augmented Generation, belgeleri parçalayıp (chunking) gömme vektörlerine (embeddings) dönüştürerek sorguya en ilgili bilgiyi getirip modele bağlam olarak sunma yöntemidir. Modeli yeniden eğitmeden güncel ve özel verilerle konuşturur.",
    vibecodingWarning:
      "AI varsayılan olarak rastgele sabit boyutlu chunking ve tek başına vektör araması yazar; bu da teknik terimlerde zayıf sonuç verir. Hibrit arama (BM25 + vektör), kaynak atfı ve erişim yetkisi filtrelemesini kontrol et.",
    realWorldLink: "pgvector ile teknik dokümantasyon ve kişisel not araması.",
  },
  {
    id: "ai-agentic",
    title: "Agentic Workflows",
    parentId: "ai-context-arch",
    category: "ai",
    level: 3,
    status: "planned",
    summary:
      "LLM'lerin dış araçları (tool calling) kullanarak plan yapması, gözlemlemesi ve çok adımlı görevleri tamamlamasıdır. Deterministik iş akışları ile otonom döngüler arasında doğru dengeyi kurmak esastır.",
    vibecodingWarning:
      "Yapay zeka ajan döngülerinde maksimum adım sınırı (max steps) veya insan onayı (human-in-the-loop) koymazsa sonsuz döngüye girip yıkıcı yan etkiler üretebilir. Her araç çağrısına şema doğrulama ve bütçe sınırı koy.",
    realWorldLink: "Araç çağıran kod inceleme, veri toplama ve otomasyon ajanları.",
  },

  {
    id: "ai-discipline",
    title: "Engineering Discipline",
    parentId: "ai",
    category: "ai",
    level: 2,
    status: "planned",
    summary:
      "Yapay zeka destekli kod üretimini 'vibecoding' kaosundan çıkarıp güvenilir mühendisliğe dönüştüren doğrulama alışkanlıklarıdır. Hızı korurken kalite ve güvenlik çıtasını düşürmemeyi hedefler.",
    vibecodingWarning:
      "AI kendinden son derece emin bir tonda yanlış kod veya yanlış açıklama üretebilir. 'Güvenilir görünen metin' ile 'kanıtlanmış çalışan sistem' arasındaki farkı asla unutma.",
    realWorldLink: "Otomatik typecheck/test kapıları ve sistematik AI kod denetimi.",
  },
  {
    id: "ai-code-review",
    title: "AI Code Review & Verification",
    parentId: "ai-discipline",
    category: "ai",
    level: 3,
    status: "planned",
    summary:
      "Yapay zekanın ürettiği her değişikliği tıpkı bir takım arkadaşının PR'ı gibi satır satır inceleme, derleme, test etme ve mimariye uygunluğunu doğrulama pratiğidir.",
    vibecodingWarning:
      "Uzun AI diff'lerini okumadan 'Accept All' yapmak gizli güvenlik açıklarını, gereksiz paketleri ve sessiz mantık hatalarını projeye sokar. Değişiklikleri küçük fazlara böl ve her fazda `tsc` / `build` / manuel doğrulama yap.",
    realWorldLink: "DevTree'nin 4 kontrollü fazda, her fazda doğrulanarak geliştirilmesi.",
  },
  {
    id: "ai-hallucination",
    title: "Hallucination Detection",
    parentId: "ai-discipline",
    category: "ai",
    level: 3,
    status: "planned",
    summary:
      "Modelin gerçekte var olmayan kütüphane API'leri, paket adları, yapılandırma bayrakları veya istatistikler uydurmasını yakalama becerisidir. Özellikle güvenlik ve bağımlılık ekleme aşamasında kritiktir.",
    vibecodingWarning:
      "LLM'ler var olmayan npm/PyPI paket adları uydurabilir (slopsquatting riski) veya eski sürümden kalma kaldırılmış metotları önerebilir. Her yeni paket ve kritik API çağrısını resmi belgelerden ve derleyiciden doğrula.",
    realWorldLink: "Paket kurulum öncesi npm kaydı ve TypeScript tip tanımı kontrolü.",
  },

  // =========================================================================
  // G) TOOLS & DEPLOYMENT
  // =========================================================================
  {
    id: "tools",
    title: "Tools & Deployment",
    parentId: "root",
    category: "tools",
    level: 1,
    status: "planned",
    summary:
      "Kodun yerel bilgisayardan çıkıp versiyonlanarak, paketlenerek, otomatik test edilerek gerçek kullanıcıların erişebileceği üretim ortamına güvenle taşınması sürecidir.",
    vibecodingWarning:
      "Yapay zeka 'benim makinemde çalışıyor' seviyesinde kod üretir ama build pipeline, ortam değişkenleri ve üretim loglarını göz ardı eder. Dağıtım ve gözlemlenebilirliği ilk günden planla.",
    realWorldLink: "GitHub -> CI kontrolü -> Vercel / bulut üretim dağıtımı.",
  },
  {
    id: "tools-vcs",
    title: "Version Control",
    parentId: "tools",
    category: "tools",
    level: 2,
    status: "planned",
    summary:
      "Kod tabanındaki her değişikliğin geçmişini kayıt altına alan, paralel çalışmayı ve gerektiğinde güvenle geri dönmeyi sağlayan temel mühendislik aracıdır.",
    vibecodingWarning:
      "AI büyük değişiklikler yapmadan önce temiz bir commit veya branch almazsan, hatalı bir üretimi geri almak çok zorlaşır. Her anlamlı fazı temiz bir commit ile sabitle.",
    realWorldLink: "Özellik dalları (feature branches) ve düzenli commit geçmişi.",
  },
  {
    id: "vcs-git",
    title: "Git",
    parentId: "tools-vcs",
    category: "tools",
    level: 3,
    status: "planned",
    summary:
      "Dağıtık sürüm kontrol sistemidir; commit, branch, merge, rebase, diff ve stash gibi işlemlerle kod geçmişini tam denetim altında tutar.",
    vibecodingWarning:
      "Yapay zeka çakışma çözerken `git reset --hard` veya `git push --force` gibi veri kaybına yol açabilecek yıkıcı komutlar önerebilir. Yıkıcı Git komutlarını çalıştırmadan önce `git status` ve `git diff` ile durumu doğrula.",
    realWorldLink: "Atomik commit'ler, `git bisect` ile hata bulma ve temiz rebase.",
  },
  {
    id: "vcs-github",
    title: "GitHub (PR / Branching)",
    parentId: "tools-vcs",
    category: "tools",
    level: 3,
    status: "planned",
    summary:
      "Kod barındırma, Pull Request inceleme, dal koruma kuralları ve ekip içi iş birliği platformudur. Değişikliklerin ana dala geçmeden önce gözden geçirilmesini ve CI'dan geçmesini standartlaştırır.",
    vibecodingWarning:
      "AI ile tek seferde 2000 satırlık dev PR'lar oluşturmak incelemeyi imkansızlaştırır. Küçük, tek amaçlı PR'lar aç ve `main` dalında otomatik kontrol kurallarını aktif tut.",
    realWorldLink: "Preview deployment tetikleyen Pull Request ve kod inceleme akışı.",
  },

  {
    id: "tools-devops",
    title: "DevOps",
    parentId: "tools",
    category: "tools",
    level: 2,
    status: "planned",
    summary:
      "Geliştirme ve operasyon süreçlerini konteynerleştirme, otomasyon ve gözlemlenebilirlik ile birleştirerek tekrarlanabilir, güvenilir yazılımlar teslim etme kültürüdür.",
    vibecodingWarning:
      "Yapay zeka yapılandırma dosyalarında (Dockerfile, YAML) gereksiz yetkiler (root user) veya kırık önbellek katmanları üretebilir. Her pipeline ve imajı yerel veya staging ortamında doğrula.",
    realWorldLink: "Docker imajları, GitHub Actions ve merkezi hata takibi.",
  },
  {
    id: "devops-docker",
    title: "Docker & Containers",
    parentId: "tools-devops",
    category: "tools",
    level: 3,
    status: "planned",
    summary:
      "Uygulamayı tüm bağımlılıkları ve çalışma zamanıyla birlikte izole, taşınabilir bir paket (container) haline getirir. Geliştirme, test ve üretim ortamları arasındaki sürpriz farkları ortadan kaldırır.",
    vibecodingWarning:
      "AI sıkça `latest` etiketi kullanan, `root` kullanıcısıyla çalışan, `.dockerignore` eklemeyen ve çok aşamalı (multi-stage) build yapmayan şişkin Dockerfile'lar yazar. İmaj boyutunu ve gizli dosya kopyalanmadığını kontrol et.",
    realWorldLink: "Multi-stage Next.js veya PostgreSQL yerel geliştirme `docker-compose.yml`.",
  },
  {
    id: "devops-cicd",
    title: "CI/CD Pipelines",
    parentId: "tools-devops",
    category: "tools",
    level: 3,
    status: "planned",
    summary:
      "Her kod gönderiminde lint, tip kontrolü, test, build ve dağıtım adımlarını otomatik çalıştıran boru hatlarıdır. İnsan kaynaklı unutkanlıkları azaltır ve bozuk kodun üretime çıkmasını engeller.",
    vibecodingWarning:
      "Yapay zeka CI süresini uzatan önbelleksiz iş akışları veya Pull Request'lere gereksiz yazma yetkisi veren GitHub Actions izinleri yazabilir. En az yetki (`permissions: contents: read`) ve hızlı fail-fast sırası kullan.",
    realWorldLink: "GitHub Actions ile `typecheck` + `lint` + `build` doğrulaması.",
  },
  {
    id: "devops-logging",
    title: "Logging & Monitoring",
    parentId: "tools-devops",
    category: "tools",
    level: 3,
    status: "planned",
    summary:
      "Üretimdeki sistemin sağlığını yapılandırılmış loglar, metrikler, hata izleme ve alarmlarla görünür kılmaktır. Kullanıcı şikayet etmeden önce sorunları tespit etmeyi sağlar.",
    vibecodingWarning:
      "AI hata yakalama bloklarında tüm kullanıcı nesnesini, parolayı veya auth header'ını `console.log` ile loglara basabilir. Loglarda kişisel veri (PII) ve gizli anahtar sızmadığından emin ol.",
    realWorldLink: "Yapılandırılmış JSON logları, Sentry hata izleme ve uptime kontrolleri.",
  },

  {
    id: "tools-cloud",
    title: "Cloud & Hosting",
    parentId: "tools",
    category: "tools",
    level: 2,
    status: "planned",
    summary:
      "Uygulamaların küresel kullanıcı kitlesine erişilebilir, güvenli ve maliyet kontrollü biçimde sunulmasını sağlayan bulut altyapıları ve yönetilen platformlardır.",
    vibecodingWarning:
      "Yapay zeka bulut hizmetlerinin fiyatlandırma tuzaklarını (egress, boşta çalışan kaynaklar, sınırsız fonksiyon çağrısı) hesaba katmaz. Her bulut kurulumunda bütçe uyarısı ve kullanım limiti tanımla.",
    realWorldLink: "Vercel frontend dağıtımı, yönetilen veritabanı ve nesne depolama.",
  },
  {
    id: "cloud-aws-azure",
    title: "AWS / Azure",
    parentId: "tools-cloud",
    category: "tools",
    level: 3,
    status: "planned",
    summary:
      "Hesaplama, depolama, ağ, kimlik yönetimi (IAM) ve kurumsal veri servislerini sunan büyük bulut sağlayıcılarıdır. İnce ayarlı altyapı kontrolü ve kurumsal uyumluluk gerektiğinde standart tercihtir.",
    vibecodingWarning:
      "AI IAM politikalarında işin kolayına kaçıp `Action: \"*\"` ve `Resource: \"*\"` önerebilir veya S3 bucket'ını yanlışlıkla herkese açık bırakabilir. IAM rollerini en dar yetkiyle tanımla ve bütçe alarmı kur.",
    realWorldLink: "S3 nesne depolama, yönetilen RDS ve bulut konteyner servisleri.",
  },
  {
    id: "cloud-vercel-edge",
    title: "Vercel & Edge",
    parentId: "tools-cloud",
    category: "tools",
    level: 3,
    status: "planned",
    summary:
      "Next.js ve modern web uygulamaları için sıfır yapılandırmalı dağıtım, PR önizleme URL'leri ve kullanıcıya coğrafi olarak en yakın noktada çalışan Edge ağı sunar.",
    vibecodingWarning:
      "Yapay zeka Edge Runtime içinde Node.js'e özgü modüller (`fs`, `crypto` alt API'leri) kullanarak yalnızca deploy sırasında patlayan hatalar üretebilir. Edge ve Node.js çalışma zamanı farklarını doğrula.",
    realWorldLink: "Kişisel portföy ve DevTree projesinin küresel CDN/Edge yayını.",
  },
  {
    id: "cloud-serverless",
    title: "Serverless Basics",
    parentId: "tools-cloud",
    category: "tools",
    level: 3,
    status: "planned",
    summary:
      "Sunucu yönetimi olmadan yalnızca istek geldiğinde çalışan, otomatik ölçeklenen fonksiyon mimarisidir. Düşük ve değişken trafikli servislerde operasyonel yükü ve maliyeti azaltır.",
    vibecodingWarning:
      "AI serverless fonksiyonlarda her istekte yeni veritabanı bağlantısı açıp bağlantı havuzunu (connection pool) tüketebilir veya uzun süren işleri timeout sınırına takabilir. Connection pooling ve cold start etkisini kontrol et.",
    realWorldLink: "Next.js Route Handlers, webhook alıcıları ve zamanlanmış görevler.",
  },

  // =========================================================================
  // H) SYSTEMS & LOW-LEVEL
  // =========================================================================
  {
    id: "systems",
    title: "Systems & Low-Level",
    parentId: "root",
    category: "systems",
    level: 1,
    status: "planned",
    summary:
      "Yazılımın işletim sistemi çekirdeği, terminal ortamı, gömülü donanım ve robotik haberleşme katmanlarıyla doğrudan buluştuğu alandır. Fiziksel dünya ile gerçek zamanlı etkileşim kuran sistemlerin omurgasıdır.",
    vibecodingWarning:
      "Donanım ve düşük seviye katmanlarda yapılan bir hata yalnızca ekranı bozmaz; cihazı kilitleyebilir veya fiziksel hasara yol açabilir. AI üretimi düşük seviye kodları mutlaka simülasyon ve güvenlik sınırlarıyla test et.",
    realWorldLink: "Linux geliştirme ortamı, gömülü sensör düğümleri ve robotik iletişim.",
  },
  {
    id: "sys-environment",
    title: "Environment",
    parentId: "systems",
    category: "systems",
    level: 2,
    status: "planned",
    summary:
      "Mühendisin günlük çalışma zemini olan Linux işletim sistemi, kabuk (shell) araçları ve otomasyon betikleridir. Komut satırına hakimiyet hem yerel geliştirmede hem sunucu yönetiminde hız kazandırır.",
    vibecodingWarning:
      "AI ortam değişkenleri, dosya izinleri (`chmod 777` gibi güvensiz kısayollar) veya WSL-Windows dosya sistemi farkları konusunda riskli komutlar önerebilir. Komutların neyi değiştirdiğini çalıştırmadan önce oku.",
    realWorldLink: "Ubuntu / WSL2 üzerinde geliştirme, süreç izleme ve otomasyon.",
  },
  {
    id: "sys-linux",
    title: "Linux & Terminal (Ubuntu / WSL)",
    parentId: "sys-environment",
    category: "systems",
    level: 3,
    status: "planned",
    summary:
      "Sunucuların, bulut konteynerlerinin ve robotik sistemlerin fiili standart işletim sistemidir. Dosya izinleri, süreç yönetimi, SSH, paket yöneticileri ve borulama (piping) temel yetkinliklerdir.",
    vibecodingWarning:
      "Yapay zeka sorun çözmek için gereksiz `sudo` veya `chmod -R 777` önerebilir; bu sistem güvenliğini ve paket bütünlüğünü bozar. İzinleri minimum düzeyde tut ve WSL üzerinde Linux dosya sisteminde çalış.",
    realWorldLink: "WSL2 Ubuntu ortamında servis geliştirme, `systemd` ve SSH yönetimi.",
  },
  {
    id: "sys-shell",
    title: "Shell Scripting",
    parentId: "sys-environment",
    category: "systems",
    level: 3,
    status: "planned",
    summary:
      "Tekrarlayan kurulum, yedekleme, log analizi ve derleme görevlerini Bash/POSIX kabuk betikleriyle otomatikleştirmektir. Küçük araçları birleştirerek güçlü iş akışları oluşturur.",
    vibecodingWarning:
      "AI tırnaksız değişken (`rm -rf $DIR/*`) veya hata durumunda durmayan betikler yazarak tehlikeli sonuçlara yol açabilir. Betiklerde `set -euo pipefail` kullan, değişkenleri çift tırnak içine al ve ShellCheck ile doğrula.",
    realWorldLink: "Otomatik ortam kurulum, veritabanı yedekleme ve derleme betikleri.",
  },

  {
    id: "sys-robotics",
    title: "Robotics & Automotive",
    parentId: "systems",
    category: "systems",
    level: 2,
    status: "planned",
    summary:
      "Sensörlerden veri okuma, gerçek zamanlı veri yolları üzerinden haberleşme ve eyleyicileri (actuator) kararlı biçimde kontrol etme disiplinidir. Zamanlama determinizmi ve güvenlik kritik öneme sahiptir.",
    vibecodingWarning:
      "Yapay zeka fiziksel birimleri (rad/deg, m/mm), zamanlama gecikmelerini ve donanım güvenlik limitlerini kolayca karıştırabilir. Gerçek donanıma güç vermeden önce her mesajı ve limiti log/simülasyonla doğrula.",
    realWorldLink: "Otonom araç sensör hattı, gömülü kontrol kartları ve ROS 2 düğümleri.",
  },
  {
    id: "sys-embedded-c",
    title: "Embedded C / Microcontrollers",
    parentId: "sys-robotics",
    category: "systems",
    level: 3,
    status: "planned",
    summary:
      "Kısıtlı RAM ve işlemci gücüne sahip mikrodenetleyiciler (STM32, ESP32, AVR) üzerinde donanım kaydedicileri, kesmeler (interrupts), PWM, SPI/I2C/UART ile doğrudan çalışan yazılımlardır.",
    vibecodingWarning:
      "AI kesme servis rutinleri (ISR) içinde bloklayıcı `delay()` veya `printf()` yazabilir, donanım register erişiminde `volatile` anahtar kelimesini unutabilir. Datasheet pin haritasını ve saat ayarlarını bizzat doğrula.",
    realWorldLink: "STM32/ESP32 ile sensör okuma, motor sürme ve telemetri aktarımı.",
  },
  {
    id: "sys-can-bus",
    title: "CAN Bus & Topic Architecture",
    parentId: "sys-robotics",
    category: "systems",
    level: 3,
    status: "planned",
    summary:
      "Otomotiv ve robotikte elektriksel gürültüye dayanıklı, öncelik tabanlı deterministik haberleşme protokolü (CAN) ile düğümler arası gevşek bağlı yayın/abonelik (pub/sub) topic mimarisidir.",
    vibecodingWarning:
      "Yapay zeka CAN çerçevelerinde byte sırasını (endianness), bit maskelemesini veya DBC ölçekleme/offset değerlerini sıkça yanlış hesaplar. Gerçek CAN dump verisiyle (`candump`) çözümlenen değerleri mutlaka karşılaştır.",
    realWorldLink: "Araç/robot telemetri çerçevelerini okuyup görselleştiren CAN düğümü.",
  },
  {
    id: "sys-ros",
    title: "ROS / ROS 2 Basics",
    parentId: "sys-robotics",
    category: "systems",
    level: 3,
    status: "planned",
    summary:
      "Robotik yazılımları düğümler (nodes), topic'ler, servisler, aksiyonlar ve DDS tabanlı QoS politikalarıyla modüler hale getiren standart çerçevedir. Sensör, algılama, planlama ve kontrol katmanlarını birbirine bağlar.",
    vibecodingWarning:
      "AI ROS 1 (`rospy`/`roscpp`) ile ROS 2 (`rclpy`/`rclcpp`) API'lerini sıkça birbirine karıştırır ve uyumsuz QoS (Reliable vs. Best Effort) ayarları nedeniyle sessizce veri alamayan düğümler yazar. `ros2 topic info -v` ile bağlantıyı doğrula.",
    realWorldLink: "Sensör verisini dinleyen, işleyen ve komut yayınlayan ROS 2 paketi.",
  },
];

export const DEV_TREE_NODE_MAP: Record<string, DevTreeNode> = Object.fromEntries(
  DEV_TREE_NODES.map((node) => [node.id, node])
);

export function getChildrenOfNode(parentId: string): DevTreeNode[] {
  return DEV_TREE_NODES.filter((node) => node.parentId === parentId);
}
