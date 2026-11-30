# Borç ekleme kolaylığı Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Borç formunda açık ay ön seçili gelsin; "Kredi kartı" türü ve "Tek ödeme" modu.

**Architecture:** Tek ödeme = 1 taksitli borç; veri modeli/takvim değişmez. Yeni enum değeri migration ile; varsayılan
tarih saf fonksiyon; form `?ay=` sorgusunu okur.

**Tech Stack:** Vue 3 `<script setup>` + TS, Pinia, vue-router, Vitest + @vue/test-utils. Yeni bağımlılık yok.

**Spec:** `docs/superpowers/specs/2026-12-01-borc-ekleme-kolaylik-design.md`

## Global Constraints

- Tür değeri `credit_card`, etiket "Kredi kartı". Mod etiketleri "Tek ödeme" / "Taksitli". Gösterim metni "Tek ödeme".
- Commit mesajlarında Claude/Co-Authored-By satırı yok.
- Migration yalnızca enum'a değer ekler; uygulamayı kullanıcı SQL Editor'da yapar.

## Review Focus

- `?ay=` geçersiz (`2026-13`, dizi, boş) → bugün.
- 31'inde açıp 30 çeken aya (veya Şubat'a) bakarken ekleme → ayın son günü.
- Tek ödemeden taksitliye ve geri geçiş: gizli alanlardaki eski değerler (paidCount 5, amountKind 'total') kaydı bozmamalı.
- Kredi kartı seçip sonra taksitliye geçen kullanıcı → tür kredi kartı kalır, plan taksitli.
- Düzenlemede 1 taksitli banka kredisi → Tek ödeme modunda açılır, kaydetme planı değiştirmez.

---

### Task 1: Domain ve migration

**Files:** Modify `src/domain/debt.ts`, `src/domain/dates.ts`, testleri `debt.spec.ts`, `dates.spec.ts`;
Create `supabase/migrations/20261201120000_credit_card.sql`

**Produces:**

- `DebtType` += `'credit_card'`; `DEBT_TYPE_LABELS.credit_card = 'Kredi kartı'` (sıra: bank_loan, credit_card, installment_purchase, personal, other).
- `defaultDueDate(today: IsoDate, month: YearMonth | null): IsoDate` (dates.ts) — month null/bu ay → today; aksi halde
  o ayda `min(today günü, ayın gün sayısı)`.

- [ ] Step 1: Failing testler: `defaultDueDate('2026-12-01', null) === '2026-12-01'`; `('2026-12-01','2026-12')` aynı;
      `('2026-12-01','2027-01') === '2027-01-01'`; `('2027-01-31','2027-02') === '2027-02-28'`; `('2026-12-15','2026-10') === '2026-10-15'`;
      `DEBT_TYPE_LABELS.credit_card === 'Kredi kartı'`.
- [ ] Step 2: `npx vitest run src/domain` → FAIL
- [ ] Step 3: Uygula; migration: `alter type public.debt_type add value if not exists 'credit_card' after 'bank_loan';`
- [ ] Step 4: Aynı komut → PASS
- [ ] Step 5: Commit `feat(domain): kredi kartı türü ve ay için varsayılan tarih`

### Task 2: Form — ay ön seçimi ve Tek ödeme modu

**Files:** Modify `src/views/DebtsView.vue`, `src/views/DebtFormView.vue`; Create `src/views/__tests__/DebtFormView.spec.ts`

**Consumes:** `defaultDueDate`, `isYearMonth`, `credit_card`.

- [ ] Step 1: Failing testler (debts store `save` spy'lı, router memory history; `todayInIstanbul` için sistem saati `vi.setSystemTime`):
  - `?ay=2027-01` ile açılınca tarih alanı `2027-01-01` (bugün 2026-12-01); `?ay=xyz` → `2026-12-01`.
  - "Kredi kartı" tıklanınca "Tek ödeme" `aria-pressed="true"`; "Taksit sayısı" etiketi yok.
  - Tek ödemede ad + tutar 1500,00 + tarih `2027-01-20` → `save` ilk argümanı `{type:'credit_card', installmentCount:1, paymentDay:20, shiftWeekend:false, firstDueDate:'2027-01-20'}`,
    plan tek taksit 150000.
  - Taksitliye geçip paidCount 3, sonra Tek ödemeye dönünce kayıtta taksit ödenmiş değil (paidAt null).
  - Düzenlemede `installmentCount: 1` olan borç → "Tek ödeme" seçili.
- [ ] Step 2: `npx vitest run src/views` → FAIL
- [ ] Step 3: Uygula: `DebtsView` "Borç ekle" → `{ name:'debt-new', query: month !== currentMonth ? { ay: month } : {} }`;
      formda `plan: 'single' | 'installments'` (yeni borçta tür kredi kartıysa single); tür değişiminde kredi kartı → single,
      diğer tür → değiştirmez. Önizleme single'da `count 1, paymentDay = tarihin günü, shiftWeekend false, amount installment, paidCount 0`.
      Single'da gizlenen alanlar spec'teki gibi; tarih etiketi "Ödeme tarihi".
- [ ] Step 4: `npx vitest run` → PASS
- [ ] Step 5: Commit `feat(ui): borç formunda seçili ay ve tek ödeme`

### Task 3: Gösterim "Tek ödeme"

**Files:** Modify `src/views/DebtDetailView.vue`, `src/components/DebtsOverview.vue`; test `src/components/__tests__/DebtsOverview.spec.ts` (yeni)

- [ ] Step 1: Failing test: 1 taksitli borç Genel listesinde "Tek ödeme" gösterir, "1/1 taksit" göstermez.
- [ ] Step 2: FAIL gör
- [ ] Step 3: Uygula (detayda "Kalan taksit" yerine tek ödemede "Durum: Ödendi/Ödenmedi" değil — yalnızca etiket "Tek ödeme" ve değer `remainingCount ? 'Ödenmedi' : 'Ödendi'`).
- [ ] Step 4: `npx vitest run`, `npx vue-tsc --build`, `npx eslint .`, `npx prettier --check src` temiz
- [ ] Step 5: Commit `feat(ui): tek ödemeli borçları "Tek ödeme" olarak göster`; README'ye migration notu, DESIGN.md'ye satır
