# Borçlar: Bu ay / Genel — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Borçlar ekranına varsayılanı "Bu ay" olan Bu ay / Genel geçişi.

**Architecture:** Saf `monthDebtView()` hesabı domain'de; `DebtsView` sekme + adres durumu tutar, `DebtsMonth` ve `DebtsOverview` (mevcut içerik) parçalarını gösterir.

**Tech Stack:** Vue 3, Pinia, Vue Router, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-borclar-bu-ay-genel-design.md`

## Global Constraints

- Arayüz Türkçe; para kuruş (`Kurus`), tarih `IsoDate` string; "bugün" `todayInIstanbul()`.
- Commit mesajlarında Claude/Co-Authored-By satırı yok.

## Review Focus

- Ayın son günü / ilk günü vadeli taksit doğru aya düşmeli (Task 1 testi: `2026-11-30` Kasım'da, `2026-12-01` değil).
- Kısmi tutarla ödenmiş taksit: Ödenen `paidAmount` ile, Kalan'a girmez (Task 1 testi).
- Bugün vadeli ödenmemiş taksit gecikmiş sayılmaz (Task 1 testi).
- Hiç taksiti olmayan ay: boş durum mesajı, toplamlar ₺0 (Task 2'de elle kontrol).
- Geçersiz `?ay=` değeri: içinde bulunulan aya düşer (`isYearMonth` kontrolü, Task 2).

---

### Task 1: `monthDebtView` hesabı

**Files:** Modify `src/domain/debt.ts`; Test `src/domain/__tests__/debt.spec.ts`

**Interfaces — Produces:**
```ts
export interface MonthInstallmentRow { debtId: string; debtName: string; installment: Installment; status: InstallmentStatus }
export interface MonthDebtView {
  rows: MonthInstallmentRow[]          // seçili ayda vadesi olanlar; dueDate, sonra debtName (tr) sırası
  total: Kurus; paid: Kurus; remaining: Kurus
  overdue: MonthInstallmentRow[]       // yalnızca month === toYearMonth(today) iken: önceki aylardan ödenmemiş, dueDate sırası; aksi halde []
  overdueTotal: Kurus
}
export function monthDebtView(debts: readonly Debt[], month: YearMonth, today: IsoDate): MonthDebtView
```
Arşivlenmiş borçlar tamamen dışarıda.

- [ ] **Step 1: Failing testler** (`describe('monthDebtView')`), bugün `2026-11-15`, ay `2026-11`:
  - `"ayın taksitlerini toplar, ödeneni paidAmount ile sayar"`: A borcu `2026-11-10` 1000₺ ödenmiş paidAmount 900₺; B borcu `2026-11-30` 500₺ ödenmemiş, `2026-12-01` 500₺ → rows 2 adet, total 150000, paid 90000, remaining 50000.
  - `"önceki aylardan ödenmemişler gecikmiş bölümünde, toplama girmez"`: A'nın `2026-10-10` 1000₺ ödenmemiş → overdue 1, overdueTotal 100000, total değişmez.
  - `"bugün vadeli olan gecikmiş değil"`: `2026-11-15` ödenmemiş → status `'due_today'`, overdue boş.
  - `"geçmiş ayda gecikmiş bölümü boş, satır overdue etiketli"`: ay `2026-10` → overdue `[]`, `2026-10-10` satırının status'u `'overdue'`.
  - `"arşivli borç görünmez"`, `"sıra: tarih sonra ad"`.
- [ ] **Step 2:** `npx vitest run src/domain/__tests__/debt.spec.ts` → FAIL (`monthDebtView` yok)
- [ ] **Step 3:** Uygula (mevcut `installmentStatus`, `sumKurus`, `toYearMonth` kullan).
- [ ] **Step 4:** PASS → commit `feat(domain): borçların aylık görünümü`.

### Task 2: Ekran — Bu ay / Genel

**Files:**
- Create `src/components/DebtsMonth.vue` (props: `month: YearMonth`; emits `update:month`), `src/components/DebtsOverview.vue` (mevcut `DebtsView` içeriği: özet kartı, Aktif/Kapanan, liste — taşınır, davranış değişmez)
- Modify `src/views/DebtsView.vue`: `HeaderAction` + `SegmentedControl` (Bu ay / Genel) + yükleme/hata durumu; `gorunum` ve `ay` query'den (`CashflowView`'deki `month` computed deseni; Bu ay ve güncel ay varsayılanken query'ye yazılmaz).
- Test `src/components/__tests__/DebtsMonth.spec.ts`

`DebtsMonth` içeriği: `MonthSwitcher`; özet kartı "Bu ayki taksitler" + Ödenen / Kalan; varsa kırmızı "Gecikmiş" bölümü (toplam + satırlar); ay listesi. Satır: borç adı, `formatTRDate(dueDate)`, tutar, sağda ödenmişse ✓ (ödenen tutar), değilse "Ödendi" düğmesi → `store.markPaid(installment.id)`; durum `overdue` ise kırmızı "gecikmiş" etiketi. Satırın geri kalanı `RouterLink` → `{ name: 'debt', params: { id: debtId } }`. Boş ay: "Bu ay taksit yok".

- [ ] **Step 1: Failing test** (Pinia test store'u, `markPaid` spy): `"Ödendi düğmesi taksiti işaretler"` — tıklayınca `markPaid` ilgili installment id ile çağrılır; `"boş ayda mesaj gösterir"`.
- [ ] **Step 2:** FAIL → **Step 3:** uygula → **Step 4:** `npx vitest run`, `npm run type-check`, `npm run lint` temiz.
- [ ] **Step 5:** Tarayıcı: Bu ay varsayılan; ay değişimi; Genel eski ekranla aynı; detaydan geri dönünce görünüm/ay korunuyor; `?ay=xyz` → güncel ay. Commit `feat(ui): Borçlar'da Bu ay / Genel görünümü` + push.
