# Duely

Kişisel borç, kredi kartı ve gelir/gider takip uygulaması (tek kullanıcılı PWA).
Vue 3 + Vite + TypeScript, veriler Supabase'de. Tasarım ve yol haritası: [docs/DESIGN.md](docs/DESIGN.md)

## Gereksinimler

- Node.js 22.18+ (veya 24 LTS) ve npm 11 (`npm install -g npm@11`)
- Ücretsiz bir [Supabase](https://supabase.com) projesi

## İlk kurulum (bir kez)

1. **Supabase projesi oluştur** (bölge: Frankfurt `eu-central-1`).
2. **Kayıtları kapat:** Authentication → Sign In / Providers → *Allow new users to sign up* **kapalı**.
3. **Kullanıcını oluştur:** Authentication → Users → *Add user* → *Create new user*
   (e-posta + güçlü şifre, *Auto Confirm User* işaretli).
4. **Anahtarları al:** Project Settings → API Keys → Project URL ve **Publishable key**.
5. Repo kökünde `.env.example` dosyasını `.env` olarak kopyala ve bu iki değeri yaz.
6. `supabase/migrations/` altındaki SQL dosyalarını sırayla SQL Editor'da çalıştır (varsa).

## Çalıştırma

```powershell
npm install
npm run dev          # http://localhost:5173
npm run test:unit    # unit testler (watch modu; tek sefer için: npx vitest run)
npm run build        # tip kontrolü + üretim derlemesi
```

Telefonda denemek için: `npm run dev -- --host` ve aynı Wi-Fi'dan bilgisayarın IP'si ile aç.
Ana ekrana ekleme (PWA) için HTTPS gerekir; bunu canlı ortamda (Vercel) yapacağız.
