import { config, fields, collection, singleton } from '@keystatic/core'

const githubRepo = process.env.NEXT_PUBLIC_KEYSTATIC_GITHUB_REPO
const isProd = process.env.NODE_ENV === 'production'

function getStorage() {
  if (isProd && githubRepo && githubRepo.includes('/')) {
    const [owner, name] = githubRepo.split('/')
    return {
      kind: 'github' as const,
      repo: { owner, name },
    }
  }
  return { kind: 'local' as const }
}

export default config({
  storage: getStorage(),
  ui: {
    brand: {
      name: 'Berat Akarsu CMS',
    },
  },
  singletons: {
    hero: singleton({
      label: 'Ana Sayfa (Hero & Fotoğraf)',
      path: 'content/hero',
      format: { data: 'json' },
      schema: {
        headline: fields.text({
          label: 'Ana Başlık',
          multiline: true,
        }),
        description: fields.text({
          label: 'Kısa Açıklama',
          multiline: true,
        }),
        image: fields.image({
          label: 'Hero Fotoğrafı',
          directory: 'public/images/portfolio',
          publicPath: '/images/portfolio/',
        }),
        alt: fields.text({
          label: 'Fotoğraf Açıklaması (Alt)',
        }),
        captionKicker: fields.text({
          label: 'Görsel Üst Etiketi (örn. Güncel Odak · 2026)',
        }),
        captionTitle: fields.text({
          label: 'Görsel Alt Başlığı',
        }),
        headlineEn: fields.text({
          label: 'Ana Başlık (İngilizce - Opsiyonel)',
          multiline: true,
        }),
        descriptionEn: fields.text({
          label: 'Kısa Açıklama (İngilizce - Opsiyonel)',
          multiline: true,
        }),
        captionKickerEn: fields.text({
          label: 'Görsel Üst Etiketi (İngilizce - Opsiyonel)',
        }),
        captionTitleEn: fields.text({
          label: 'Görsel Alt Başlığı (İngilizce - Opsiyonel)',
        }),
      },
    }),
    about: singleton({
      label: 'Hakkımda',
      path: 'content/about',
      format: { data: 'json' },
      schema: {
        kicker: fields.text({ label: 'Üst Etiket (TR)' }),
        kickerEn: fields.text({ label: 'Üst Etiket (EN - Opsiyonel)' }),
        title: fields.text({ label: 'Başlık (TR)' }),
        titleEn: fields.text({ label: 'Başlık (EN - Opsiyonel)' }),
        intro: fields.text({
          label: 'Giriş Paragrafı (TR)',
          multiline: true,
        }),
        introEn: fields.text({
          label: 'Giriş Paragrafı (EN - Opsiyonel)',
          multiline: true,
        }),
        body: fields.text({
          label: 'Detaylı Tanıtım (TR)',
          multiline: true,
        }),
        bodyEn: fields.text({
          label: 'Detaylı Tanıtım (EN - Opsiyonel)',
          multiline: true,
        }),
        focusAreas: fields.array(
          fields.object({
            title: fields.text({ label: 'Alan Başlığı (TR)' }),
            titleEn: fields.text({ label: 'Alan Başlığı (EN - Opsiyonel)' }),
            description: fields.text({
              label: 'Açıklama (TR)',
              multiline: true,
            }),
            descriptionEn: fields.text({
              label: 'Açıklama (EN - Opsiyonel)',
              multiline: true,
            }),
          }),
          {
            label: 'Neler Yapıyorum? (Odak Alanları)',
            itemLabel: (props) =>
              props.fields.title.value || 'Odak Alanı',
          }
        ),
        cvFile: fields.file({
          label: 'CV Dosyası (PDF - Opsiyonel)',
          directory: 'public/files',
          publicPath: '/files/',
        }),
        nowUpdatedAt: fields.text({
          label: 'Şu An (Now) — Son Güncelleme (örn. Aralık 2026)',
        }),
        nowItems: fields.array(
          fields.object({
            label: fields.text({ label: 'Başlık (TR, örn. Geliştiriyorum)' }),
            labelEn: fields.text({ label: 'Başlık (EN - Opsiyonel)' }),
            value: fields.text({ label: 'Durum (TR)' }),
            valueEn: fields.text({ label: 'Durum (EN - Opsiyonel)' }),
            href: fields.text({
              label: 'Bağlantı (Opsiyonel, örn. /projeler veya https://...)',
            }),
          }),
          {
            label: 'Şu An (Now) — Güncel Odak Listesi',
            itemLabel: (props) =>
              `${props.fields.label.value || 'Durum'}: ${props.fields.value.value || ''}`,
          }
        ),
      },
    }),
  },
  collections: {
    posts: collection({
      label: 'Yazılar',
      slugField: 'title',
      path: 'app/blog/posts/*',
      format: { contentField: 'content' },
      schema: {
        title: fields.slug({ name: { label: 'Başlık' } }),
        category: fields.select({
          label: 'Kategori',
          options: [
            { label: 'Düşünceler', value: 'Düşünceler' },
            { label: 'Teknoloji', value: 'Teknoloji' },
            { label: 'Mühendislik', value: 'Mühendislik' },
            { label: 'İnceleme', value: 'İnceleme' },
          ],
          defaultValue: 'Düşünceler',
        }),
        publishedAt: fields.date({
          label: 'Yayın Tarihi',
          validation: { isRequired: true },
        }),
        summary: fields.text({
          label: 'Özet',
          multiline: true,
          validation: { isRequired: true },
        }),
        image: fields.image({
          label: 'Kapak Görseli (Opsiyonel)',
          directory: 'public/images/blog',
          publicPath: '/images/blog/',
        }),
        content: fields.mdx({
          label: 'İçerik',
          extension: 'mdx',
          options: {
            image: {
              directory: 'public/images/blog',
              publicPath: '/images/blog/',
            },
          },
        }),
      },
    }),
    projects: collection({
      label: 'Projeler',
      slugField: 'title',
      path: 'content/projects/*',
      format: { data: 'json' },
      schema: {
        title: fields.slug({ name: { label: 'Proje Adı' } }),
        order: fields.integer({
          label: 'Sıralama',
          defaultValue: 1,
        }),
        category: fields.select({
          label: 'Kategori',
          options: [
            { label: 'Web Platformu', value: 'Web Platformu' },
            { label: 'Veri & Analitik', value: 'Veri & Analitik' },
            { label: 'Otonom Sistemler', value: 'Otonom Sistemler' },
            { label: 'Eğitim', value: 'Eğitim' },
            { label: 'Yapay Zeka', value: 'Yapay Zeka' },
          ],
          defaultValue: 'Web Platformu',
        }),
        year: fields.text({ label: 'Yıl', defaultValue: '2026' }),
        role: fields.text({ label: 'Rol' }),
        summary: fields.text({ label: 'Kısa Özet', multiline: true }),
        stack: fields.array(fields.text({ label: 'Teknoloji' }), {
          label: 'Teknoloji Yığını',
          itemLabel: (props) => props.value || 'Teknoloji',
        }),
        highlightMetric: fields.text({ label: 'Öne Çıkan Etiket' }),
        visualType: fields.select({
          label: 'Görsel Tipi',
          options: [
            { label: 'Fotoğraf', value: 'image' },
            { label: 'Veri Akışı (Animasyon)', value: 'datastream' },
            { label: 'Topografya (Animasyon)', value: 'topography' },
          ],
          defaultValue: 'image',
        }),
        image: fields.image({
          label: 'Proje Fotoğrafı',
          directory: 'public/images/portfolio',
          publicPath: '/images/portfolio/',
        }),
        imageAlt: fields.text({ label: 'Fotoğraf Açıklaması (Alt)' }),
        featured: fields.checkbox({
          label: 'Öne Çıkan Büyük Kart',
          defaultValue: false,
        }),
        bentoSpan: fields.text({
          label: 'Grid Boyutu (Tailwind)',
          defaultValue: 'md:col-span-3 lg:col-span-4 lg:row-span-1',
        }),
        client: fields.text({ label: 'Bağlam / Müşteri' }),
        problem: fields.text({ label: 'Problem', multiline: true }),
        architecture: fields.text({ label: 'Mimari Karar', multiline: true }),
        outcome: fields.text({ label: 'Ölçülen Sonuç', multiline: true }),
        metrics: fields.array(
          fields.object({
            value: fields.text({ label: 'Değer' }),
            label: fields.text({ label: 'Açıklama' }),
          }),
          {
            label: 'Proje Metrikleri',
            itemLabel: (props) =>
              `${props.fields.value.value || 'Değer'} — ${props.fields.label.value || ''}`,
          }
        ),
        repoLabel: fields.text({ label: 'Repo / Domain Etiketi' }),
        demoSlug: fields.text({ label: 'Demo Slug' }),
        url: fields.url({ label: 'Canlı Site / Bağlantı (Opsiyonel)' }),
      },
    }),
    goals: collection({
      label: '2027 Hedeflerim',
      slugField: 'title',
      path: 'content/goals/*',
      format: { data: 'json' },
      schema: {
        title: fields.slug({ name: { label: 'Hedef Başlığı (TR)' } }),
        titleEn: fields.text({ label: 'Hedef Başlığı (EN - Opsiyonel)' }),
        order: fields.integer({
          label: 'Sıralama',
          defaultValue: 1,
        }),
        year: fields.text({
          label: 'Yıl',
          defaultValue: '2027',
        }),
        category: fields.select({
          label: 'Kategori',
          options: [
            { label: 'Yazılım', value: 'Yazılım' },
            { label: 'Otonom / Robotik', value: 'Otonom / Robotik' },
            { label: 'Kariyer', value: 'Kariyer' },
            { label: 'Kişisel', value: 'Kişisel' },
          ],
          defaultValue: 'Yazılım',
        }),
        status: fields.select({
          label: 'Durum',
          options: [
            { label: 'Planlandı', value: 'planned' },
            { label: 'Devam Ediyor', value: 'in_progress' },
            { label: 'Tamamlandı', value: 'completed' },
          ],
          defaultValue: 'in_progress',
        }),
        summary: fields.text({
          label: 'Açıklama (TR)',
          multiline: true,
        }),
        summaryEn: fields.text({
          label: 'Açıklama (EN - Opsiyonel)',
          multiline: true,
        }),
        targetMetric: fields.text({
          label: 'Hedef Metrik (TR, örn. 100 Aktif Kullanıcı)',
        }),
        targetMetricEn: fields.text({
          label: 'Hedef Metrik (EN - Opsiyonel)',
        }),
        image: fields.image({
          label: 'Kapak Görseli (Opsiyonel)',
          directory: 'public/images/goals',
          publicPath: '/images/goals/',
        }),
        url: fields.url({
          label: 'İlgili Bağlantı (Opsiyonel)',
        }),
      },
    }),
    books: collection({
      label: 'Okuduğum Kitaplar',
      slugField: 'title',
      path: 'content/books/*',
      format: { data: 'json' },
      schema: {
        title: fields.slug({ name: { label: 'Kitap Adı' } }),
        author: fields.text({
          label: 'Yazar',
          validation: { isRequired: true },
        }),
        finishedAt: fields.date({
          label: 'Bitirme Tarihi',
        }),
        rating: fields.integer({
          label: 'Puan (1–5, Opsiyonel)',
          validation: { min: 1, max: 5 },
        }),
        cover: fields.image({
          label: 'Kitap Kapağı',
          directory: 'public/images/books',
          publicPath: '/images/books/',
        }),
        note: fields.text({
          label: 'Kısa Not / Yorum (Opsiyonel)',
          multiline: true,
        }),
      },
    }),
    experience: collection({
      label: 'Deneyim',
      slugField: 'role',
      path: 'content/experience/*',
      format: { data: 'json' },
      schema: {
        role: fields.slug({ name: { label: 'Rol / Pozisyon (TR)' } }),
        roleEn: fields.text({ label: 'Rol / Pozisyon (EN - Opsiyonel)' }),
        order: fields.integer({
          label: 'Sıralama (1 en üstte)',
          defaultValue: 1,
        }),
        period: fields.text({ label: 'Dönem (TR, örn. 2025 – Devam)' }),
        periodEn: fields.text({ label: 'Dönem (EN - Opsiyonel)' }),
        company: fields.text({ label: 'Kurum / Bağlam (TR)' }),
        companyEn: fields.text({ label: 'Kurum / Bağlam (EN - Opsiyonel)' }),
        summary: fields.text({
          label: 'Açıklama (TR)',
          multiline: true,
        }),
        summaryEn: fields.text({
          label: 'Açıklama (EN - Opsiyonel)',
          multiline: true,
        }),
      },
    }),
  },
})
