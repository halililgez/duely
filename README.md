# Duely

Kişisel borç, kredi kartı ve gelir/gider takip uygulaması (tek kullanıcılı PWA).
Vue 3 + Vite + TypeScript. Veriler yalnızca cihazda (IndexedDB) durur; sunucu ve giriş yoktur.
Tasarım ve yol haritası: [docs/DESIGN.md](docs/DESIGN.md)

## Gereksinimler

- Node.js 22.18+ (veya 24 LTS) ve npm 11 (`npm install -g npm@11`)

## Çalıştırma

```powershell
npm install
npm run dev          # http://localhost:5173
npm run test:unit    # unit testler (watch modu; tek sefer için: npx vitest run)
npm run build        # tip kontrolü + üretim derlemesi
```

Node 25 ve üstünde testler `localStorage` hatası verirse önce şunu çalıştır:

```powershell
$env:NODE_OPTIONS = '--no-experimental-webstorage'
```

Telefonda denemek için: `npm run dev -- --host` ve aynı Wi-Fi'dan bilgisayarın IP'si ile aç.
Ana ekrana ekleme (PWA) için HTTPS gerekir; canlı adresi (Vercel) kullan.

## Canlı ortam

- **Uygulama:** Vercel bu repoya bağlı; `main`'e her push otomatik deploy edilir. Ortam değişkeni gerekmez.
- **CI:** `.github/workflows/ci.yml` her push ve PR'da format, lint, test ve build çalıştırır.

## Yedek

Veriler yalnızca telefonda durur: uygulama silinirse ya da tarayıcı verisi temizlenirse **kayıtlar da gider**.

- **Yedek al:** Ayarlar → Yedek → **Dışa aktar**. Dosyayı (`duely-yedek-YYYY-AA-GG.json`) telefonun dışında bir
  yerde sakla. Dosya şifresizdir. Son yedek 30 günden eskiyse Ayarlar'da uyarı çıkar.
- **Geri yükle:** Ayarlar → Yedek → **İçe aktar**. Cihazdaki tüm veriler dosyadakiyle değiştirilir.

## Taşıma (Supabase'den, bir kez)

Eski sürümdeki kayıtlar kendiliğinden gelmez; içe aktarana kadar uygulama boş görünür.

1. Supabase → **SQL Editor**'da [scripts/supabase-disa-aktar.sql](scripts/supabase-disa-aktar.sql) dosyasının
   içeriğini çalıştır (yalnızca okur).
2. Tek satırlık `yedek` hücresinin **tamamını** kopyala, bir `.json` dosyasına kaydet ve telefona gönder.
3. Telefonda **ana ekrandaki uygulamada** Ayarlar → **İçe aktar** (iPhone'da Safari ile ana ekran uygulaması
   ayrı depo kullanır).
4. Borçları, taksitlerin ödendi işaretlerini ve gelir/gider kayıtlarını kontrol et; ardından bir **Dışa aktar**.
5. Her şey yerindeyse sil: Supabase projesi, GitHub secrets (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`), eski yedek artifact'ları ve Vercel ortam değişkenleri.

Ücretsiz Supabase projeleri istek almazsa duraklatılır; taşımayı bekletme (duraklarsa panelden yeniden başlat).

## Lisans

[MIT](LICENSE)
