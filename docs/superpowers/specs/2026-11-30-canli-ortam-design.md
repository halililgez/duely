# Canlı ortam: keep-alive ve haftalık yedek (Faz 5)

## Neden

Uygulama Vercel'de canlı, CI çalışıyor (ikisi zaten kurulu). Eksik: Supabase free proje 7 gün istek almazsa
duraklar; veriler için de yedek yok. "Her şey ücretsiz ve sağlam" şartıyla ikisi GitHub Actions ile çözülür.

## Hedefler / hedef dışı / anti-hedef

- Hedef: projeyi uyanık tutan zamanlanmış istek; haftalık, şifreli veritabanı yedeği; geri yükleme talimatı.
- Hedef dışı: Vercel/CI kurulumu (var), otomatik geri yükleme, yedeklerin 90 günden uzun saklanması.
- Anti-hedef: şifresiz yedek ya da herhangi bir secret'ın repoya/loga düşmesi; ücretli servis.

## Yaklaşımlar

- **A (kullanıcı seçti):** şifreli dump GitHub Actions artifact'ı olarak, 90 gün saklama. Ek repo/token yok.
- B: ayrı özel repoya commit, sınırsız geçmiş; token kurulumu gerektirir. Seçilmedi.

## Tasarım (benim kararlarım)

- **`.github/workflows/keep-alive.yml`:** cron her 3 günde bir (`0 6 */3 * *`) + elle çalıştırma.
  `curl -fsS "$SUPABASE_URL/rest/v1/categories?select=id&limit=1"` publishable key ile; RLS boş dizi döner ama
  istek projeyi aktif sayar. HTTP hatasında iş kırmızı olur (GitHub e-postayla bildirir).
- **`.github/workflows/backup.yml`:** her pazar 03:00 İstanbul (`0 0 * * 0` UTC) + elle çalıştırma.
  - Sunucu sürümüyle uyumlu `pg_dump` (PGDG apt'den `postgresql-client-17`; Supabase sürümü farklıysa ona göre).
  - `pg_dump --schema=public --no-owner --no-privileges --format=custom` → `gpg --symmetric --cipher-algo AES256`
    (parola `BACKUP_PASSPHRASE`, `--batch --pinentry-mode loopback`); şifresiz dosya diske yazılmaz (pipe).
  - Artifact adı `duely-backup-YYYY-MM-DD`, `retention-days: 90`.
  - Bağlantı: Supabase **Session pooler** adresi (GitHub runner'ları IPv4; doğrudan bağlantı IPv6).
- **Secrets (kullanıcı ekler):** `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_DB_URL`
  (session pooler URI, şifre dahil), `BACKUP_PASSPHRASE` (parolayı ayrıca güvenli bir yerde sakla).
- **Yetki:** her iki workflow `permissions: contents: read`; secrets yalnızca env ile, loga yazılmaz.
- **README:** "Canlı ortam" bölümü: secret'ların nereden alınacağı, elle yedek alma, geri yükleme
  (`gpg -d … | pg_restore --clean --if-exists --no-owner -d <db>`), Auth kullanıcısının yedekte olmadığı ve
  yeni projede aynı kullanıcı id'si gerekmesi notu. `DESIGN.md` Faz 5 ✅.

## Builder'a kalan

- Workflow'ları `actionlint` ile doğrula; secrets eklendikten sonra ikisini `workflow_dispatch` ile birer kez çalıştır,
  yedeği indirip yerelde `gpg -d | pg_restore --list` ile okunabildiğini kontrol et.
