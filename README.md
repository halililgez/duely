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
Ana ekrana ekleme (PWA) için HTTPS gerekir; canlı adresi (Vercel) kullan.

## Canlı ortam

- **Uygulama:** Vercel bu repoya bağlı; `main`'e her push otomatik deploy edilir. Vercel'de proje ortam
  değişkenleri olarak `VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY` tanımlı olmalı.
- **CI:** `.github/workflows/ci.yml` her push ve PR'da format, lint, test ve build çalıştırır.
- **Keep-alive:** `.github/workflows/keep-alive.yml` 3 günde bir Supabase'e girişsiz küçük bir istek atar
  (free proje 7 gün istek almazsa duraklatılır). Veri okumaz.
- **Yedek:** `.github/workflows/backup.yml` her pazar 03:00 (İstanbul) `public` şemasının şifreli yedeğini
  alır; çalışmanın sayfasında artifact olarak **90 gün** saklanır.

İki iş başarısız olursa GitHub sana e-posta gönderir.

**Yeni migration:** `supabase/migrations/` altına yeni bir dosya eklendiğinde onu Supabase **SQL Editor**'da
çalıştır, sonra `main`'e push et (önce kod yayına çıkarsa yeni alanlar kaydedilemez).

### Secret'lar (bir kez)

GitHub → repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Nereden |
| --- | --- |
| `SUPABASE_URL` | Supabase → Project Settings → API Keys → Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Aynı sayfa → Publishable key (`sb_publishable_...`) |
| `SUPABASE_DB_URL` | Supabase → **Connect** → **Session pooler** URI; `[YOUR-PASSWORD]` yerine veritabanı şifren |
| `BACKUP_PASSPHRASE` | Kendin belirlediğin uzun bir parola |

> `BACKUP_PASSPHRASE`'i ayrıca bir parola yöneticisinde sakla. **Kaybedersen yedekler açılamaz.**
> Doğrudan bağlantı (Direct connection) değil Session pooler kullan: GitHub sunucuları IPv4, doğrudan bağlantı IPv6.

Ekledikten sonra ikisini elle bir kez çalıştırıp dene:

```powershell
gh workflow run keep-alive.yml
```

```powershell
gh workflow run backup.yml
```

### Yedeği geri yükleme

Gerekenler: `gh`, GnuPG 2.2+ (Windows'ta Gpg4win) ve PostgreSQL 17 istemcisi (`pg_restore`).
Komutlar PowerShell içindir. **`gpg -d … | pg_restore` gibi pipe kullanma:** Windows PowerShell ikili veriyi pipe'ta
bozar. Yedeği önce dosyaya çöz, işin bitince düz dosyayı sil.

```powershell
gh run list --workflow backup.yml
```

```powershell
gh run download <run-id> -n duely-backup-YYYY-MM-DD
```

```powershell
gpg -o duely.dump -d duely-backup-YYYY-MM-DD.dump.gpg
```

```powershell
pg_restore --list duely.dump
```

Yedekte `public` şemasının kendisi de var; onu geri yüklemek şemayı silip Supabase'in yetkilerini kaybettirir.
Şema satırını çıkaran bir liste hazırla (sonraki komutlar bu listeyi kullanır):

```powershell
pg_restore --list duely.dump | Where-Object { $_ -notmatch 'SCHEMA - public' } | Set-Content -Encoding ascii liste.txt
```

**Aynı projeye (veriyi eski haline döndürmek):** tablolar silinip yedekteki haliyle yeniden kurulur.

```powershell
pg_restore --clean --if-exists --no-owner -L liste.txt -d "<SUPABASE_DB_URL>" duely.dump
```

**Yeni bir projeye:** giriş hesabı (Supabase Auth) yedekte yok. Yeni projede kullanıcını oluştur (bkz. İlk kurulum),
migration'ları **çalıştırma**, sonra üç adımda yükle:

```powershell
pg_restore --section=pre-data --section=data --no-owner -L liste.txt -d "<YENİ_DB_URL>" duely.dump
```

SQL Editor'da satırları yeni kullanıcıya bağla (bu aşamada kısıtlar henüz yok, sıra önemli değil):

```sql
update public.debts set user_id = '<yeni-kullanici-id>';
update public.debt_installments set user_id = '<yeni-kullanici-id>';
update public.categories set user_id = '<yeni-kullanici-id>';
update public.cashflow_items set user_id = '<yeni-kullanici-id>';
update public.cashflow_occurrences set user_id = '<yeni-kullanici-id>';
```

```powershell
pg_restore --section=post-data --no-owner -L liste.txt -d "<YENİ_DB_URL>" duely.dump
```

Son adım kısıtları, index'leri ve RLS politikalarını kurar. Bitince temizle:

```powershell
Remove-Item duely.dump, liste.txt
```
