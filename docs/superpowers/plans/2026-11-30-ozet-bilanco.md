# Özet: ayın bilançosu ve yaklaşan ödemeler — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Özet ekranında "Ay sonunda kalacak" bilançosu, yaklaşan ödemeler ve Bu ay / Genel görünümü.

**Architecture:** Saf `src/domain/calendar.ts` taksitleri ve gelir-gider tekrarlarını tek `CalendarEntry` listesinde birleştirir; bilanço ve yaklaşanlar bu listeden türetilir. `DashboardView` iki store'u yükler, `DashboardMonth` / `DashboardOverview` bileşenlerini gösterir.

**Tech Stack:** Vue 3, Pinia, Vue Router, Vitest, @vue/test-utils.

**Spec:** `docs/superpowers/specs/2026-11-30-ozet-bilanco-design.md`

## Global Constraints

- Arayüz Türkçe; para `Kurus` (tam sayı), tarih `IsoDate` string; "bugün" `todayInIstanbul()`.
- Rakam yalnızca o ayın akışı; devir/bakiye yok.
- Commit mesajlarında Claude/Co-Authored-By satırı yok.

## Review Focus

- Atlanan (skipped) gelir-gider tekrarı bilançoya da yaklaşanlara da girmez (Task 1 testi).
- Tarihi elle başka aya kaydırılmış tekrar, yeni tarihinin ayında sayılır (Task 1 testi: `buildOccurrences` override'ı → `dueDate`).
- Yaklaşan penceresi sınırı: bugün+6 dahil, bugün+7 hariç; bugün vadeli dahil (Task 1 testi).
- Kısmi ödenmiş taksit: Taksit "ödenen" `paidAmount` ile; kalacak rakamı beklenen `amount` ile (Task 1 testi).
- Store'lardan biri hata verirse ekran boş rakam göstermez, hata kartı + "Tekrar dene" (Task 2, tarayıcıda ağ kesilerek elle).

---

### Task 1: Takvim hesabı

**Files:** Create `src/domain/calendar.ts`; Test `src/domain/__tests__/calendar.spec.ts`

**Interfaces — Produces:**
```ts
export interface CalendarEntry {
  key: string                    // 'inst:<installment.id>' | 'cf:<item.id>|<originalDate>'
  source: 'installment' | 'cashflow'
  direction: 'in' | 'out'
  title: string
  dueDate: IsoDate
  amount: Kurus
  settledAt: IsoDate | null
  settledAmount: Kurus | null    // taksit: paidAmount ?? amount; gelir-gider: amount (completed ise)
  debtId?: string
  installment?: Installment
  occurrence?: Occurrence
}
export interface MonthBalance {
  income: KindTotals; expense: KindTotals; installments: KindTotals   // KindTotals: '@/domain/cashflow'
  leftover: Kurus                // income.expected - expense.expected - installments.expected
  overdueBefore: Kurus           // month === toYearMonth(today) iken: dueDate < ayın 1'i, ödenmemiş 'out' toplamı; aksi 0
}
export function buildCalendar(debts: readonly Debt[], items: readonly CashflowItem[], records: readonly OccurrenceRecord[], from: IsoDate, to: IsoDate): CalendarEntry[]
export function monthBalance(entries: readonly CalendarEntry[], month: YearMonth, today: IsoDate): MonthBalance
export function upcomingPayments(entries: readonly CalendarEntry[], today: IsoDate, days?: number): CalendarEntry[]  // days varsayılan 7
```
`buildCalendar`: arşivli borçlar hariç; gelir-gider `buildOccurrences(items, records, from, to)` (atlananlar zaten hariç); taksitler `[from, to]` aralığında; sonuç `dueDate`, sonra `title` ('tr') sıralı. Taksitte `installments.done` = ödenenlerin `paidAmount ?? amount`.

- [ ] **Step 1: Failing testler** (bugün `2026-11-15`; yardımcılarla bir borç + aylık gelir 40.000₺ (gün 1) + aylık gider 15.000₺ (gün 2)):
  - `"ayın bilançosu: gelir - gider - taksit"`: Kasım taksiti 4.100₺ → `leftover` 2090000 kuruş (40000−15000−4100 = 20900₺).
  - `"kısmi ödenmiş taksit: ödenen paidAmount, kalacak beklenenle"`: taksit 4.100₺ paidAmount 3.000₺ → `installments.done` 300000, `installments.expected` 410000, `leftover` değişmez.
  - `"atlanan tekrar girmez"`: gider Kasım tekrarı `isSkipped` kaydı → `expense.expected` 0, `upcomingPayments` onu içermez.
  - `"başka aya kaydırılmış tekrar yeni ayında sayılır"`: gider Kasım tekrarı `dueDate: '2026-12-03'` kaydı → Kasım `expense.expected` 0, Aralık 1500000.
  - `"önceki aylardan ödenmemiş çıkışlar ayrı"`: Ekim taksiti ödenmemiş + Ekim gideri tamamlanmamış → Kasım `overdueBefore` = ikisinin toplamı; `monthBalance(..., '2026-10', today).overdueBefore` 0; Kasım `leftover` etkilenmez.
  - `"yaklaşan: bugün dahil 7 gün, yalnız ödenmemiş çıkışlar"`: `2026-11-15` ve `2026-11-21` dahil, `2026-11-22` hariç; gelir ve ödenmiş olanlar hariç; sıra tarih.
  - `"arşivli borç yok"`.
- [ ] **Step 2:** `npx vitest run src/domain/__tests__/calendar.spec.ts` → FAIL (modül yok)
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** PASS → commit `feat(domain): ortak takvim, aylık bilanço ve yaklaşan ödemeler`.

### Task 2: Özet ekranı

**Files:**
- Create `src/components/DashboardMonth.vue` (prop/model `month: YearMonth`), `src/components/DashboardOverview.vue`, `src/components/PaymentRow.vue`
- Modify `src/views/DashboardView.vue` (tamamen yeniden), `src/components/PlaceholderSection.vue` kullanımı Özet'ten kalkar (bileşen silinmez)
- Test `src/components/__tests__/DashboardMonth.spec.ts`

**Interfaces — Consumes:** Task 1'in `buildCalendar`, `monthBalance`, `upcomingPayments`, `CalendarEntry`.

- `DashboardView`: `HeaderAction` yok; `SegmentedControl` Bu ay / Genel + `?gorunum=genel`, `?ay=` (DebtsView ile aynı desen); `onMounted` → `Promise.all([debts.load(), cashflow.load()])`, hata → tek kart + "Tekrar dene" (`load(true)`); yüklenene kadar iskelet.
- `DashboardMonth`: `MonthSwitcher`; takvim aralığı = ayın 1'inden 12 ay öncesi … ay sonu (yaklaşanlar için ay sonu < bugün+6 ise bugün+6). Kart: etiket geçmiş ayda "Ay sonunda kalan", diğerlerinde "Ay sonunda kalacak" + `leftover` (negatifse kırmızı); satırlar "Gelir ₺X · alınan ₺Y", "Gider ₺X · ödenen ₺Y", "Taksit ₺X · ödenen ₺Y"; `overdueBefore > 0` → kırmızı "Önceki aylardan ödenmemiş ₺X". Yaklaşan ödemeler (yalnız içinde bulunulan ay seçiliyken): başlık "Yaklaşan ödemeler (7 gün)", boşsa "Önümüzdeki 7 günde ödeme yok."
- `PaymentRow` (prop `entry: CalendarEntry`): yuvarlak işaret + başlık, `formatTRDate(dueDate)`, tutar; işaret → taksitte `debts.markPaid(id)`, gelir-giderde `cashflow.toggleCompleted(occurrence)`, hata `ui.toast`; satırın geri kalanı taksitte `{ name: 'debt', params: { id: debtId } }`, gelir-giderde `{ name: 'cashflow', query: { ay: toYearMonth(dueDate) } }`.
- `DashboardOverview`: "Toplam kalan borç" (`debts.totalRemaining`), "Borçsuz: <tarih>" (aktif borçların en geç `summary.endDate`'i; yoksa satır yok), "Gecikmiş ödemeler ₺X" (bugünden önce ödenmemiş tüm 'out' kalemler, 12 ay penceresi).

- [ ] **Step 1: Failing test** (`DashboardMonth.spec.ts`, Pinia + `matchMedia` stub, DebtsMonth testi deseni): `"ay sonunda kalacak rakamını gösterir"` (40.000 gelir, 15.000 gider, 4.100 taksit → metinde "₺20.900,00"); `"yaklaşan ödemede işaret taksiti ödendi yapar"` (`markPaid` id ile); `"geçmiş ayda etiket 'Ay sonunda kalan'"`.
- [ ] **Step 2:** FAIL → **Step 3:** uygula → **Step 4:** `npx vitest run`, `npm run type-check`, `npm run lint` temiz.
- [ ] **Step 5:** Tarayıcı (sayfa belleğine örnek veri, veritabanına yazmadan): rakam, üç satır, gecikmiş uyarısı, yaklaşanlar, işaret, Genel, ay değişimi, geçersiz `?ay=`. Commit `feat(ui): Özet ekranında aylık bilanço ve yaklaşan ödemeler`.
- [ ] **Step 6:** `docs/DESIGN.md` Faz 4 satırında tamamlanan kısmı işaretle; son inceleme sonrası push.
