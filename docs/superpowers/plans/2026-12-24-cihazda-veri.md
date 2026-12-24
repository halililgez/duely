# Cihazda veri Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Verinin telefonda IndexedDB'de durduğu, girişsiz çalışan ve elle yedeklenen Duely.

**Architecture:** `src/data/` fonksiyon imzaları korunur, içleri Supabase yerine Dexie olur. Domain tipleri (kuruş, camelCase) olduğu gibi saklanır; yedek dosyası bu kayıtların JSON'udur.

**Tech Stack:** Vue 3, Pinia, TypeScript, Dexie; test: Vitest + `fake-indexeddb`.

**Spec:** `docs/superpowers/specs/2026-12-24-cihazda-veri-design.md`

## Global Constraints

- Branch: `feat/cihazda-veri`. Commit mesajlarına Claude imza satırı eklenmez.
- Arayüz Türkçe; tasarım kuralları `CLAUDE.md`'deki token ve hazır sınıflar (375px, açık/karanlık).
- Tutarlar kuruş cinsinden tam sayı; tarihler `'YYYY-MM-DD'` string.
- `src/domain/` değişmez. `src/data/{debts,cashflow,categories}.ts` dışa açılan imzaları değişmez.
- Her görev sonunda `npx vitest run` ve `npm run type-check` geçer.

## Review Focus

- Bozuk, yabancı ya da yeni sürümlü yedek dosyası: reddedilir, mevcut veri aynen kalır (Task 1).
- Kopyala-yapıştırda yarım kalmış JSON: anlaşılır Türkçe hata, veri aynen kalır (Task 1).
- Paylaşım penceresinin iptal edilmesi: "son yedek" tarihi güncellenmez (Task 6).
- iOS'ta ana ekran uygulaması ile Safari ayrı depo kullanır: içe aktarma talimatı "ana ekrandaki uygulamada" der (Task 7).
- Aynı adlı kategori: "Bu adda bir kategori zaten var" mesajı korunur (Task 3).

---

### Task 1: Veritabanı ve yedek biçimi

**Files:**
- Create: `src/data/db.ts`, `src/data/backup.ts`, `src/data/__tests__/backup.spec.ts`
- Modify: `package.json` (`npm i dexie`, `npm i -D fake-indexeddb`)

**Interfaces — Produces:**

```ts
// db.ts
export type DebtRecord = Omit<Debt, 'installments'>
export type InstallmentRecord = Installment & { id: string; debtId: string }
export type ItemRecord = CashflowItem & { createdAt: string }
export const db: Dexie & {
  categories: Table<Category, string>        // 'id, &name'
  debts: Table<DebtRecord, string>           // 'id'
  installments: Table<InstallmentRecord, string> // 'id, debtId, &[debtId+seq]'
  items: Table<ItemRecord, string>           // 'id, categoryId'
  occurrences: Table<OccurrenceRecord, string>   // 'id, itemId, &[itemId+originalDate]'
}
export const newId: () => string // crypto.randomUUID

// backup.ts
export interface Backup {
  app: 'duely'; version: 1; exportedAt: string
  categories: Category[]; debts: DebtRecord[]; installments: InstallmentRecord[]
  items: ItemRecord[]; occurrences: OccurrenceRecord[]
}
export function createBackup(): Promise<Backup>
export function parseBackup(text: string): Backup   // geçersizse DataError
export function restoreBackup(backup: Backup): Promise<void> // tek rw transaction: temizle + bulkAdd
```

- [ ] **Step 1: Başarısız testleri yaz** (`import 'fake-indexeddb/auto'`), her tablodan en az bir kayıtla:
  - `dışa aktar → temizle → içe aktar` aynı kayıtları geri getirir (`toEqual`).
  - `parseBackup('{"app":"duely"')`, `parseBackup('{}')`, `version: 2`, eksik tablo, `amount: 12.5`, `amount: 0` olan taksit, olmayan borca bağlı taksit: `DataError`.
  - `restoreBackup` iki aynı `(debtId, seq)` ile reddeder ve önceki veri durur.
- [ ] **Step 2:** `npx vitest run src/data` → FAIL (modül yok).
- [ ] **Step 3:** `db.ts` ve `backup.ts`'i yaz. `parseBackup` zorunlu alanları, tiplerini, pozitif tam sayı tutarları ve referansları (`debtId`, `itemId`, `categoryId`) elle doğrular; şema kütüphanesi eklenmez. Hata metinleri: "Dosya okunamadı: geçerli bir Duely yedeği değil", sürüm için "Bu yedek daha yeni bir sürümle alınmış".
- [ ] **Step 4:** `npx vitest run src/data` → PASS.
- [ ] **Step 5:** Commit `feat(veri): IndexedDB şeması ve yedek biçimi`.

### Task 2: Supabase'den taşıma sorgusu

**Files:**
- Create: `scripts/supabase-disa-aktar.sql`, `supabase/tests/export.test.mjs` (geçici; Task 7'de silinir)

**Interfaces — Consumes:** Task 1'deki `Backup` biçimi. **Produces:** tek satır, tek `yedek` sütunu döndüren salt okunur sorgu.

- [ ] **Step 1:** `export.test.mjs`: `harness.mjs` ile her tabloya kayıt ekle (ödenmiş ve ödenmemiş taksit, `1234.56` tutar, kategorisiz kalem), sorguyu çalıştır. Beklenen: `app === 'duely'`, `version === 1`, tutar `123456`, alanlar camelCase, `rule` iç içe nesne (`startDate`, `dayOfMonth` …), tarihler `'YYYY-MM-DD'`, boş tablo `[]`.
- [ ] **Step 2:** `npx vitest run supabase/tests/export.test.mjs` → FAIL.
- [ ] **Step 3:** Sorguyu `jsonb_build_object` + `coalesce(jsonb_agg(...), '[]')` ile yaz; tutarlar `(x * 100)::bigint`, `user_id` alınmaz.
- [ ] **Step 4:** Testi çalıştır → PASS. Çıktıyı bir kez `parseBackup`'tan da geçir.
- [ ] **Step 5:** Commit `feat(veri): Supabase taşıma sorgusu`.

### Task 3: Kategoriler ve gelir/gider Dexie'ye

**Files:**
- Modify: `src/data/categories.ts`, `src/data/cashflow.ts`, `src/data/errors.ts`
- Test: `src/data/__tests__/cashflow.spec.ts`

**Interfaces — Consumes:** `db`, `newId`. **Produces:** mevcut dışa açılan imzalar aynen.

- [ ] **Step 1:** Testler:
  - Kategoriler `sortOrder`, sonra ada göre (`localeCompare 'tr'`) sıralı; aynı ad → `'Bu adda bir kategori zaten var'`.
  - Kategori silinince kalem kalır, `categoryId === null`.
  - Kalem silinince tekrar kayıtları silinir.
  - Aynı `(itemId, originalDate)` için ikinci `upsertOccurrence` aynı `id`'yi günceller.
  - `frequency: 'once'` kaydında `interval === 1`, `endDate === null`; güncelleme `createdAt`'i korur.
- [ ] **Step 2:** FAIL gör.
- [ ] **Step 3:** İki dosyayı Dexie ile yeniden yaz; silmeler transaction içinde; bugünkü trim ve kural-dışı alanları null'lama davranışı korunur. `errors.ts`'te ağ/oturum eşlemesi yerine `QuotaExceededError` → "cihazda yer kalmadı".
- [ ] **Step 4:** PASS gör.
- [ ] **Step 5:** Commit `feat(veri): kategori ve gelir/gider cihazda`.

### Task 4: Borçlar Dexie'ye

**Files:**
- Modify: `src/data/debts.ts`
- Test: `src/data/__tests__/debts.spec.ts`

**Interfaces — Consumes:** `db`, `newId`. **Produces:** mevcut dışa açılan imzalar aynen.

- [ ] **Step 1:** `supabase/tests/debts.test.mjs`'deki davranışlar:
  - Plansız yeni borç → `DataError`; olmayan `id` ile kayıt → `DataError`.
  - `installments: null` → yalnız borç bilgisi değişir, taksitler ve `isArchived` korunur.
  - Plan verilirse taksitler tamamen değişir; yinelenen `seq` tüm işlemi geri alır.
  - Borç silinince taksitleri silinir.
  - `fetchDebt` taksitleri `seq` sırasıyla döndürür, yoksa `null`.
- [ ] **Step 2:** FAIL gör.
- [ ] **Step 3:** Yeniden yaz; `saveDebt` ve `deleteDebt` `debts` + `installments` üzerinde tek rw transaction.
- [ ] **Step 4:** PASS gör.
- [ ] **Step 5:** Commit `feat(veri): borçlar cihazda`.

### Task 5: Girişi ve Supabase istemcisini kaldır

**Files:**
- Delete: `src/views/LoginView.vue`, `src/stores/auth.ts`, `src/data/supabase.ts`, `.env.example`
- Modify: `src/router/index.ts`, `src/App.vue`, `src/views/SettingsView.vue`, `env.d.ts`, `vite.config.ts` (yorum), `package.json` (`npm uninstall @supabase/supabase-js`)
- Test: `src/router/__tests__/routes.spec.ts`, `src/components/__tests__/QuickAdd.spec.ts` (mock'lar kalkar)

- [ ] **Step 1:** `routes.spec.ts`'e test: `router.hasRoute('login') === false`. FAIL gör.
- [ ] **Step 2:** `/giris`, `beforeEach` koruması, `meta.public`, "Hesap" bölümü ve auth mock'ları silinir. Bilinmeyen `/giris` adresi mevcut catch-all ile `/`'ye gider.
- [ ] **Step 3:** `npx vitest run`, `npm run build` → geçer; `src` içinde `supabase|useAuthStore` araması boş.
- [ ] **Step 4:** Commit `feat!: giriş ve Supabase istemcisi kaldırıldı`.

### Task 6: Ayarlar'da yedek

**Files:**
- Create: `src/data/backupFile.ts`, `src/components/BackupSection.vue`, `src/components/__tests__/BackupSection.spec.ts`
- Modify: `src/views/SettingsView.vue`, `src/main.ts`

**Interfaces — Consumes:** `createBackup`, `parseBackup`, `restoreBackup`. **Produces:**

```ts
export const LAST_BACKUP_KEY = 'duely.lastBackupAt'
export function saveBackupFile(): Promise<boolean> // false: kullanıcı vazgeçti
export function isBackupStale(lastIso: string | null, now: Date): boolean // yok ya da > 30 gün
```

- [ ] **Step 1:** Testler: 31 gün → eski, 30 gün → değil, `null` → eski; `navigator.share` `AbortError` verirse `LAST_BACKUP_KEY` yazılmaz; içe aktarmada `window.confirm` reddedilirse veri değişmez; bozuk dosyada `error-box`/toast mesajı görünür.
- [ ] **Step 2:** FAIL gör.
- [ ] **Step 3:** Dosya adı `duely-yedek-YYYY-MM-DD.json`. `navigator.canShare({ files })` varsa paylaşım penceresi, yoksa indirme bağlantısı. Bölüm: "Yedek" başlığı, "Dışa aktar", "İçe aktar", son yedek tarihi; veri varken yedek eskiyse `notice-warn`. Onay metni: "Cihazdaki tüm veriler dosyadakiyle değiştirilecek. Devam edilsin mi?". Başarılı içe aktarmadan sonra `window.location.reload()`. `main.ts`'te `navigator.storage?.persist?.()`.
- [ ] **Step 4:** PASS gör; tarayıcıda 375px, açık ve karanlık modda ekle → dışa aktar → sil → içe aktar akışını dene.
- [ ] **Step 5:** Commit `feat(ayarlar): yedek dışa/içe aktarma`.

### Task 7: Temizlik ve belgeler

**Files:**
- Delete: `supabase/`, `.github/workflows/backup.yml`, `.github/workflows/keep-alive.yml`
- Modify: `README.md`, `docs/DESIGN.md`, `src/views/SettingsView.vue`, `.gitignore`, `package.json` (`@electric-sql/pglite` kaldırılır)

- [ ] **Step 1:** Sil ve bağımlılığı kaldır. Ayarlar'da "Tüm hakları saklıdır." → "MIT lisansı."
- [ ] **Step 2:** README ve DESIGN.md: Supabase kurulumu yerine yedek al/yükle ve "Taşıma" adımları: (1) SQL Editor'da `scripts/supabase-disa-aktar.sql`, (2) çıktıyı `.json` olarak kaydedip telefona gönder, (3) **ana ekrandaki uygulamada** İçe aktar, (4) kayıtları kontrol et, (5) sonra Supabase projesi, GitHub secrets, eski yedek artifact'ları ve Vercel ortam değişkenlerini sil.
- [ ] **Step 3:** `npx prettier --check src`, `npx eslint .`, `npx vitest run`, `npm run build` → hepsi geçer.
- [ ] **Step 4:** Commit `chore: Supabase altyapısı ve canlı ortam işleri kaldırıldı`.
