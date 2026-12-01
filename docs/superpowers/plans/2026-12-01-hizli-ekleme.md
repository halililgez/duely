# Hızlı harcama ekleme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Özet, Borçlar ve Gelir-Gider'de sağ altta "+" → kısa form → ödenmiş tek seferlik gider.

**Architecture:** Taslak üretimi ve doğrulama `src/domain/quickExpense.ts`'te saf fonksiyon; kaydetme cashflow
store'unda `addQuickExpense` (kalem + tamamlandı kaydı); arayüz `QuickExpenseSheet.vue` (`BottomSheet` içinde form)
ve `QuickAddButton.vue` (`App.vue`'da, yalnızca üç sekme rotasında). Veritabanı değişmez.

**Tech Stack:** Vue 3 `<script setup>` + TS, Pinia, Tailwind v4, lucide-vue-next, Vitest + @vue/test-utils.

**Spec:** `docs/superpowers/specs/2026-12-01-hizli-ekleme-design.md`

## Global Constraints

- Kayıt: `kind: 'expense'`, kural `{ frequency: 'once', interval: 1, startDate: date, endDate: null }`, `isActive: true`,
  `notes: null`; ardından `(item, date)` tekrarına `completedAt: date` (diğer patch alanları null/false).
- Ad boşsa → seçili kategorinin adı; kategori de yoksa → `'Harcama'`. Ad `trim` edilir.
- Tarih varsayılanı ve üst sınırı `todayInIstanbul()`; gelecek tarih reddedilir.
- Düğme yalnızca `dashboard`, `debts`, `cashflow` rotalarında; `aria-label="Harcama ekle"`. Başlıktaki mevcut "+" kalır.
- Başarıda: sheet kapanır, `ui.toast('Harcama eklendi', 'success')`, sonraki açılışta form boş.
- Kayıtlar'da tek seferlikler "Gelirler/Giderler"den çıkar, en altta "Tek seferlik" bölümünde `startDate` azalan.
- Yeni bağımlılık yok. Commit'lerde Claude/Co-Authored-By satırı yok.

## Review Focus

- İkinci yazma (ödendi işareti) başarısız → kalem store'da kalır (ödenmemiş), hata toast'ı
  `Harcama eklendi ama ödendi işaretlenemedi`, sheet kapanır (tekrar "Kaydet" ikinci kalem üretmesin).
- "Kaydet"e iki kez hızlı basma → tek kayıt (kaydederken düğme devre dışı).
- Kategori seçilip ad boş → ad = kategori adı (metin olarak saklanır; kategori sonra silinse de kalır).
- Form açıkken gün değişir → kaydederken `date > today` yeniden kontrol edilir (`today` kaydetme anında alınır).
- Rakam gizleme açık → yeni kaydın Kayıtlar'daki tutarı `MoneyText` ile gizli (mevcut satır görünümü korunur).

---

### Task 1: Domain taslağı ve store kaydı

**Files:** Create `src/domain/quickExpense.ts`, `src/domain/__tests__/quickExpense.spec.ts`,
`src/stores/__tests__/cashflow.spec.ts`; Modify `src/stores/cashflow.ts`

**Interfaces — Produces:**
- `interface QuickExpenseInput { amount: Kurus | null; name: string; categoryId: string | null; date: IsoDate }`
- `quickExpenseDraft(input, categories: readonly Category[], today: IsoDate): { draft: CashflowItemDraft } | { error: string }`
  — hatalar: tutar yok/≤0 → `'Tutarı gir.'`; `date` boş → `'Tarihi seç.'`; `date > today` → `'İleri bir tarih seçilemez.'`
- store: `addQuickExpense(input: QuickExpenseInput, categories: readonly Category[]): Promise<CashflowItem>` —
  `quickExpenseDraft(input, categories, todayInIstanbul())` hata verirse `Error(message)` fırlatır; `saveItem(draft)` sonra
  `updateOccurrence({ item, originalDate: date }, { amount: null, dueDate: null, completedAt: date, isSkipped: false })`.
  İkinci adım hata verirse `Error('Harcama eklendi ama ödendi işaretlenemedi')` fırlatır (kalem store'da kalır).

- [ ] **Step 1: Failing testler**
  - domain: `{ amount: 65000, name: '  Migros ', categoryId: null, date: '2026-12-01' }`, today `2026-12-01` →
    draft `{ kind:'expense', name:'Migros', amount:65000, categoryId:null, isActive:true, notes:null,
    rule:{ frequency:'once', interval:1, startDate:'2026-12-01', endDate:null } }`
  - ad boş + `categoryId: 'c1'` (kategori adı `Market`) → `name: 'Market'`; ikisi de yok → `'Harcama'`
  - `amount: null` / `0` → `{ error: 'Tutarı gir.' }`; `date: '2026-12-02'` → `{ error: 'İleri bir tarih seçilemez.' }`
  - store (`vi.mock('@/data/cashflow', ...)`: `saveCashflowItem` id `'i1'` döner, `upsertOccurrence` girdiyi kayda çevirir;
    fake Date 2026-12-01): `addQuickExpense` sonrası `items` 1 öğe, `records[0]`
    `{ itemId:'i1', originalDate:'2026-12-01', completedAt:'2026-12-01' }`
  - `upsertOccurrence` reddederse: `rejects.toThrow('Harcama eklendi ama ödendi işaretlenemedi')`, `items.length === 1`, `records.length === 0`
- [ ] **Step 2:** `npx vitest run src/domain/__tests__/quickExpense.spec.ts src/stores/__tests__/cashflow.spec.ts` → FAIL
- [ ] **Step 3:** Uygula
- [ ] **Step 4:** Aynı komut → PASS
- [ ] **Step 5: Commit** — `feat(domain): hızlı harcama taslağı ve kaydı`

### Task 2: `QuickExpenseSheet` ve `QuickAddButton`

**Files:** Create `src/components/QuickExpenseSheet.vue`, `src/components/QuickAddButton.vue`,
`src/components/__tests__/QuickAdd.spec.ts`; Modify `src/App.vue`

**Interfaces:** Consumes `addQuickExpense`, `QuickExpenseInput`. `QuickExpenseSheet`: `v-model:open`.
`QuickAddButton` kendi `open` ref'ini tutar ve sheet'i içerir; `App.vue` onu `showShell` iken
`['dashboard','debts','cashflow']` rota adlarında çizer.

- [ ] **Step 1: Failing testler** (memory router, `vi.mock('@/data/cashflow'|'@/data/categories', () => ({}))`, store'lar doldurulur,
  `addQuickExpense` spy'lanır, `vi.useFakeTimers({ toFake: ['Date'] })` 2026-12-01 İstanbul, `attachTo: document.body`)
  - düğme `aria-label="Harcama ekle"`; tıklayınca sheet başlığı `Harcama ekle`, `#quick-amount` odakta
  - tutar 650, "Ne için?" `Migros`, `Market` çipi → "Kaydet" → spy ilk argüman
    `{ amount: 65000, name: 'Migros', categoryId: 'c1', date: '2026-12-01' }`; sonra sheet kapalı, `ui.toasts` son
    `{ message: 'Harcama eklendi', kind: 'success' }`; tekrar açınca tutar ve ad boş
  - tutar boş → "Kaydet" → `Tutarı gir.` görünür, spy çağrılmaz
  - spy reddederse → `ui.toasts` son mesaj hata metni, sheet kapanır
  - kaydederken (bekleyen promise) "Kaydet" `disabled`
  - tarih `input[type=date]` `max="2026-12-01"`, değeri `2026-12-01`
  - `App` düzeyi: `dashboard` rotasında düğme var, `debt-new` rotasında yok
- [ ] **Step 2:** `npx vitest run src/components/__tests__/QuickAdd.spec.ts` → FAIL
- [ ] **Step 3:** Uygula: alanlar `MoneyInput id="quick-amount"`, ad `input` (placeholder `Ne için?`),
  `CategoryPicker kind="expense"`, tarih; açılışta `nextTick` ile tutar kutusuna `focus()`. Doğrulama hatası formda,
  kayıt hatası `ui.toast(errorMessage(e))`. Düğme: `fixed`, alt çubuğun üstünde
  (`bottom: calc(env(safe-area-inset-bottom) + 5rem)`), `max-w-xl` kabuğun sağ kenarına hizalı, `Plus` ikonu, brand renk, `z-30`.
- [ ] **Step 4:** Aynı komut → PASS
- [ ] **Step 5: Commit** — `feat(ui): hızlı harcama ekleme düğmesi ve formu`

### Task 3: Kayıtlar'da "Tek seferlik" bölümü

**Files:** Modify `src/views/CashflowItemsView.vue`, `docs/DESIGN.md`; Create `src/views/__tests__/CashflowItemsView.spec.ts`

- [ ] **Step 1: Failing test** — kalemler: aylık `Maaş` (income), aylık `Kira` (expense), once `Migros` (2026-11-20),
  once `Yakıt` (2026-11-28) → bölüm başlıkları sırasıyla `Gelirler`, `Giderler`, `Tek seferlik`; `Giderler` içinde yalnızca
  `Kira`; `Tek seferlik` sırası `Yakıt`, `Migros`.
- [ ] **Step 2:** `npx vitest run src/views/__tests__/CashflowItemsView.spec.ts` → FAIL
- [ ] **Step 3:** Uygula (`groups`'a üçüncü grup; satır görünümü aynı)
- [ ] **Step 4:** `npx vitest run` tümü PASS; `npx vue-tsc --build`, `npx eslint .`, `npx prettier --check src` temiz
- [ ] **Step 5: Commit** — `feat(ui): Kayıtlar'da tek seferlik bölümü`; `DESIGN.md` Faz 4 "hızlı ekleme ✅"
