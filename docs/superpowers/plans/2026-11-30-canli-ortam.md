# Canlı ortam: keep-alive ve haftalık yedek Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Supabase free projeyi uyanık tutan ve haftalık şifreli veritabanı yedeği alan iki GitHub Actions workflow'u + kurulum/geri yükleme talimatı.

**Architecture:** İki bağımsız workflow (`keep-alive.yml`, `backup.yml`), yalnızca repo secrets ile çalışır. Kod yok;
doğrulama YAML ayrıştırma + secrets eklendikten sonra `workflow_dispatch` ile gerçek çalıştırma.

**Tech Stack:** GitHub Actions (ubuntu-latest), curl, PGDG `postgresql-client-17`, gpg, `actions/upload-artifact@v4`.

**Spec:** `docs/superpowers/specs/2026-11-30-canli-ortam-design.md`

## Global Constraints

- Secret adları: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`.
- Her workflow: `permissions: contents: read`, `workflow_dispatch` açık, secrets yalnızca `env:` ile; `set -x` yok, secret echo yok.
- Keep-alive cron `0 6 */3 * *`; yedek cron `0 0 * * 0` (pazar 03:00 İstanbul).
- Yedek: `pg_dump --schema=public --no-owner --no-privileges --format=custom` | `gpg --batch --pinentry-mode loopback --symmetric --cipher-algo AES256 --passphrase-fd 3` (parola fd/ortamdan, komut satırında görünmez); şifresiz dosya diske yazılmaz.
- Artifact adı `duely-backup-YYYY-MM-DD` (UTC tarih), `retention-days: 90`, `if-no-files-found: error`.
- Commit mesajlarında Claude/Co-Authored-By satırı yok (proje kuralı). Metinler Türkçe.

## Review Focus

- Secret eksikse (henüz eklenmemiş) iş anlaşılır bir hatayla kırmızı olmalı, boş URL'ye istek atıp "başarılı" görünmemeli → her iki workflow'da ilk adım secret'ların boş olmadığını kontrol eder.
- `pg_dump` başarısız olup pipe yine de boş/eksik şifreli dosya üretmemeli → `set -o pipefail`.
- Sunucu Postgres sürümü istemciden yeniyse dump reddedilir → ilk elle çalıştırmada sürüm kontrol edilir, gerekirse istemci sürümü yükseltilir (Ruling olarak kaydedilir).
- Keep-alive 4xx/5xx döndüğünde (ör. proje zaten duraklatılmış) iş kırmızı olmalı → `curl -fsS`.
- Parola log'a düşmemeli → `--passphrase-fd` + env; `::add-mask::` gerekmez çünkü secrets otomatik maskelenir, ama komut satırına yazılmaz.

---

### Task 1: Keep-alive workflow

**Files:** Create `.github/workflows/keep-alive.yml`

- [ ] **Step 1:** Workflow'u yaz: `on: schedule (cron yukarıda) + workflow_dispatch`; tek job `ping`, `timeout-minutes: 5`;
  adım 1 `SUPABASE_URL`/`SUPABASE_PUBLISHABLE_KEY` boşsa `::error::` + `exit 1`;
  adım 2 `curl -fsS -o /dev/null -w '%{http_code}\n' "$SUPABASE_URL/rest/v1/categories?select=id&limit=1" -H "apikey: $KEY" -H "Authorization: Bearer $KEY"`.
- [ ] **Step 2:** `node -e "require('yaml').parse(require('fs').readFileSync('.github/workflows/keep-alive.yml','utf8'))"` → hata yok
  (paket yoksa Python `yaml.safe_load`).
- [ ] **Step 3: Commit** — `ci: Supabase keep-alive workflow`

### Task 2: Haftalık şifreli yedek workflow

**Files:** Create `.github/workflows/backup.yml`

- [ ] **Step 1:** Workflow'u yaz: `on: schedule + workflow_dispatch`; job `backup`, `timeout-minutes: 15`;
  adımlar: secret kontrolü (`SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`) → PGDG apt deposunu ekleyip `postgresql-client-17` kur
  → `pg_dump --version` → `set -euo pipefail; pg_dump … "$SUPABASE_DB_URL" | gpg … --output "duely-backup-$(date -u +%F).dump.gpg" 3<<<"$BACKUP_PASSPHRASE"`
  → dosya boyutu > 0 kontrolü → `actions/upload-artifact@v4` (ad, retention, if-no-files-found yukarıda).
- [ ] **Step 2:** YAML ayrıştırma (Task 1 Step 2 ile aynı komut, dosya adı değişik) → hata yok.
- [ ] **Step 3: Commit** — `ci: haftalık şifreli veritabanı yedeği`

### Task 3: Talimatlar ve canlı doğrulama

**Files:** Modify `README.md` (yeni "Canlı ortam" bölümü), `docs/DESIGN.md` (Faz 5 satırı ✅)

- [ ] **Step 1:** README "Canlı ortam" bölümü: Vercel zaten bağlı notu; dört secret'ın Supabase panelinde nereden alındığı
  (Project Settings → API Keys; Connect → **Session pooler** URI, `[YOUR-PASSWORD]` yerine DB şifresi) ve GitHub'da
  nereye eklendiği (Settings → Secrets and variables → Actions); parolayı ayrıca saklama uyarısı; elle çalıştırma
  (`gh workflow run backup.yml`); geri yükleme:
  ```powershell
  gh run download <run-id> -n duely-backup-YYYY-MM-DD
  gpg -d duely-backup-YYYY-MM-DD.dump.gpg | pg_restore --clean --if-exists --no-owner -d "<SUPABASE_DB_URL>"
  ```
  ve Auth kullanıcısının yedekte olmadığı, yeni projede aynı `user_id` ile kullanıcı gerektiği notu.
- [ ] **Step 2:** `npx prettier --check README.md docs/DESIGN.md` → temiz. Commit — `docs: canlı ortam kurulum ve geri yükleme talimatı`
- [ ] **Step 3 (kullanıcı secrets ekledikten sonra):** push → `gh workflow run keep-alive.yml` ve `gh workflow run backup.yml`;
  `gh run watch` → ikisi de success; `gh run download` ile artifact'ı indir, boyutu > 0. (Yerelde gpg/pg_restore yoksa
  `pg_restore --list` kontrolü kullanıcıya bırakılır ve raporda söylenir.)
