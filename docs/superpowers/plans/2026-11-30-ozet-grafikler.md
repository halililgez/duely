# Özet → Genel grafikler Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Özet → Genel görünümüne "Borç erimesi" ve "Aylık akış" SVG grafikleri.

**Architecture:** Veri `src/domain/charts.ts`'te iki saf fonksiyon; çizim iki bağımsız Vue bileşeni
(`DebtBurndownChart.vue`, `MonthlyFlowChart.vue`) yalnızca prop alır; `DashboardOverview.vue` veriyi hesaplayıp verir.

**Tech Stack:** Vue 3 `<script setup>` + TS, Tailwind v4, inline SVG, Vitest + @vue/test-utils. Yeni bağımlılık yok.

**Spec:** `docs/superpowers/specs/2026-11-30-ozet-grafikler-design.md`

## Global Constraints

- Grafik kütüphanesi eklenmez. Renkler Tailwind sınıflarıyla (`fill-brand-500`, `fill-slate-300 dark:fill-ink-700` vb.).
- Tutar metni yalnızca `MoneyText` ile (rakam gizleme). Şekiller gizlemede de kalır.
- Her `<svg>` `role="img"` + `aria-label`; akış grafiğinde her ay bir `<button>` (`aria-pressed`).
- Akış: `[month-2 … month+3]` (6 ay; bu ay dahil önceki 3 + sonraki 3); rakamlar `monthBalance` beklenenleri.
- Commit mesajlarında Claude/Co-Authored-By satırı yok.

## Review Focus

- Tek taksiti kalmış / bu ay bitecek borç → erime: başlangıç + tek nokta (0); çizgi tek noktada çökmemeli (en az 2 nokta: Bugün + ay).
- Kısmi ödenmiş taksit (`paidAmount < amount`, `paidAt` dolu) → ödenmiş sayılır, kalan borca girmez (mevcut `totalRemaining` ile aynı).
- Tüm aylar 0 gelir/0 çıkış → akış ölçeği 0'a bölünmemeli (NaN yükseklik yok); boş metin gösterilir.
- Gecikmiş taksitler erimede ilk ay noktasından önce düşer (zamanında ödenecek varsayımı) — "Bugün" noktasında görünür.
- Çok uzun borç (ör. 120 ay) → x etiketleri yalnızca ilk/orta/son; SVG genişliği sabit (viewBox ölçeklenir).

---

### Task 1: Domain — `debtBurndown`, `monthlyFlow`, kısa ay adı

**Files:** Create `src/domain/charts.ts`, `src/domain/__tests__/charts.spec.ts`; Modify `src/domain/dates.ts` (+ `dates.spec.ts`)

**Interfaces — Produces:**
- `formatTRMonthShort(ym: YearMonth): string` — `'2026-11'` → `'Kas'` (Intl `month: 'short'`, nokta varsa at).
- `interface Burndown { start: Kurus; points: { month: YearMonth; remaining: Kurus }[] }`
- `debtBurndown(debts: readonly Debt[], today: IsoDate): Burndown` — arşivli hariç, `paidAt === null` taksitler.
  `start` = toplamları. `points`: `toYearMonth(today)`'den başlayıp her ay için `remaining` = vadesi o ayın son gününden
  **sonra** olan ödenmemişlerin toplamı; ilk `remaining === 0` olan ayda biter. `start === 0` → `points: []`.
- `interface FlowMonth { month: YearMonth; income: Kurus; outflow: Kurus; leftover: Kurus }`
- `monthlyFlow(entries: readonly CalendarEntry[], month: YearMonth, today: IsoDate): FlowMonth[]` — 6 ay
  `shiftYearMonth(month, -2 … +3)`; her biri `monthBalance` → `income.expected`, `expense.expected + installments.expected`, `leftover`.

- [ ] **Step 1: Failing testler** (`calendar.spec.ts`'teki `inst`/`debt`/`item` yardımcılarının aynısı)
  - `formatTRMonthShort('2026-11') === 'Kas'`, `('2027-01') === 'Oca'`
  - erime: today `2026-11-15`; borç A: `11-10` 1000 (ödenmemiş), `12-10` 1000, `2027-01-10` 1000;
    borç B: `11-20` 500 ödenmiş (`paidAmount` 300); arşivli C: `12-01` 9999 →
    `{ start: 3000, points: [['2026-11',2000],['2026-12',1000],['2027-01',0]] }`
  - erime: tek taksit `11-25` 700 → `{ start: 700, points: [['2026-11', 0]] }`
  - erime: aktif borç yok → `{ start: 0, points: [] }`
  - akış: `monthlyFlow(cal, '2026-11', today).map(m => m.month)` = `['2026-09','2026-10','2026-11','2026-12','2027-01','2027-02']`;
    aylık maaş 40000 + kira 15000 + `11-12` taksit 4100 → Kasım `{ income: 4000000, outflow: 1910000, leftover: 2090000 }` (kuruş)
- [ ] **Step 2:** `npx vitest run src/domain` → yeni testler FAIL
- [ ] **Step 3:** Uygula
- [ ] **Step 4:** Aynı komut → PASS
- [ ] **Step 5: Commit** — `feat(domain): borç erimesi ve aylık akış grafik verisi`

### Task 2: `DebtBurndownChart.vue`

**Files:** Create `src/components/DebtBurndownChart.vue`, `src/components/__tests__/OverviewCharts.spec.ts`

**Interfaces:** Consumes `Burndown`. Props `{ data: Burndown }`.

- [ ] **Step 1: Failing testler**
  - `data.start = 300000`, 3 nokta → metinde `₺3.000,00` ve `Ocak 2027 borçsuz` (`formatTRMonth` son ay); `svg[role=img]` var,
    `path` `d` özniteliği `NaN` içermez.
  - `start: 0` → `Aktif borç yok.`, `svg` yok.
  - `ui.hideAmounts = true` → metinde `₺3.000,00` yok.
- [ ] **Step 2:** `npx vitest run src/components/__tests__/OverviewCharts.spec.ts` → FAIL
- [ ] **Step 3:** Uygula: `viewBox="0 0 300 120"`; noktalar `[start, ...points.remaining]`, x eşit aralıklı, y = `remaining/start`;
  çizgi `path` + altı dolgulu `path` (`fill-brand-500/15`, `stroke-brand-500`); x etiketleri: "Bugün", orta ay ve son ay
  `formatTRMonthShort`; başlık "Borç erimesi"; `aria-label` = "Kalan borç ₺… → <Ay Yıl> borçsuz" (gizlemede tutarsız).
- [ ] **Step 4:** Aynı komut → PASS
- [ ] **Step 5: Commit** — `feat(ui): borç erimesi grafiği`

### Task 3: `MonthlyFlowChart.vue` ve Genel'e bağlama

**Files:** Create `src/components/MonthlyFlowChart.vue`; Modify `src/components/DashboardOverview.vue`; Test `OverviewCharts.spec.ts`

**Interfaces:** Consumes `FlowMonth[]`, `debtBurndown`, `monthlyFlow`. Props `{ months: FlowMonth[]; current: YearMonth }`.

- [ ] **Step 1: Failing testler**
  - 6 ay → 6 `button`; `current` olan `aria-pressed="true"`; altta `Kasım 2026: Gelir ₺40.000,00 · Çıkış ₺19.100,00 · Kalan ₺20.900,00`.
  - başka aya tıklayınca satır o ayı gösterir; `leftover < 0` → kalan `text-red-600` sınıfında.
  - tüm değerler 0 → `Bu aylarda gelir ya da gider yok.`; hiçbir `rect` `height` özniteliği `NaN` değil.
  - `DashboardOverview` (DashboardMonth.spec'teki store kurulumuyla) → iki grafik başlığı da görünür.
- [ ] **Step 2:** Aynı komut → FAIL
- [ ] **Step 3:** Uygula: `viewBox="0 0 300 140"`, ay başına iki `rect` (gelir `fill-brand-500`, çıkış `fill-slate-400 dark:fill-slate-500`),
  ölçek = 6 ayın en büyük değeri; seçili ay sütunu arka planda hafif vurgulu; ay etiketleri `formatTRMonthShort`.
  `DashboardOverview`: takvimi `monthRange(month-2).from` … `monthRange(month+3).to` (ve mevcut gecikmiş hesabı için
  12 ay geri) aralığında kur; kartın altına `DebtBurndownChart` ve `MonthlyFlowChart` (her biri `card` içinde).
- [ ] **Step 4:** `npx vitest run` tümü PASS; `npx vue-tsc --build`, `npx eslint .`, `npx prettier --check src` temiz
- [ ] **Step 5: Commit** — `feat(ui): aylık akış grafiği ve Genel görünümüne grafikler`; `DESIGN.md` Faz 4 "grafikler ✅"
