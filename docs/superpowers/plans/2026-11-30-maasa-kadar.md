# "Maaşa kadar" kartı Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Özet → Bu ay ekranında bir sonraki maaş gününe kadar ödenecek toplamı ve kalemleri gösteren kart.

**Architecture:** Hesap, `src/domain/calendar.ts`'te iki saf fonksiyon (`nextPayday`, `dueBefore`). Kart ayrı bir
bileşen (`PaydayCard.vue`); takvimi ve "Maaş" kategori id'lerini `DashboardMonth`'tan prop olarak alır.
`DashboardView` kategorileri de yükler.

**Tech Stack:** Vue 3 `<script setup>` + TS, Pinia, Tailwind, Vitest + @vue/test-utils.

**Spec:** `docs/superpowers/specs/2026-11-30-maasa-kadar-design.md`

## Global Constraints

- Bakiye hiçbir yerde tutulmaz/sorulmaz; elle tarih seçimi yok.
- Maaş = kategorisinin adı `trim().toLocaleLowerCase('tr') === 'maaş'` olan gelir kalemi. DB değişikliği yok.
- Maaş günü bugünden **sonra** (bugün hariç), en fazla bugün + 60 gün içinde aranır.
- Toplam: `dueDate < maaş günü`, ödenmemiş, `direction === 'out'` (taksit + gider); geçmiş vadeliler dahil.
- Kart yalnızca içinde bulunulan ay seçiliyken görünür; bilanço kartı ile "Yaklaşan ödemeler" arasında.
- Tutarlar `MoneyText` ile (rakam gizleme). Metinler Türkçe, spec'teki gibi.
- Commit mesajlarına Claude/Co-Authored-By satırı eklenmez (proje kuralı).

## Review Focus

- Maaş bugün alınmışsa (settled) ya da bugüne denk geliyorsa → bir sonraki maaş kullanılır, bugünkü değil.
- Maaş günü kaydırılmış (override `dueDate`) tekrar → kaydırılmış tarih kullanılır.
- Maaş kategorisi silinmiş / adı değişmiş / hiç Maaş kaydı yok → "Maaş günü bilinmiyor" notu, hata yok.
- Kartta işaretlenen satır listeden düşüp geri alınamaz hale gelmemeli (`keep` kümesi, Yaklaşan'daki gibi).
- Kategoriler yüklenmeden kart "bilinmiyor" diye yanıp sönmemeli → `ready` kategorileri de beklemeli.

---

### Task 1: Domain — `nextPayday` ve `dueBefore`

**Files:**
- Modify: `src/domain/calendar.ts`
- Test: `src/domain/__tests__/calendar.spec.ts`

**Interfaces:**
- Produces:
  - `nextPayday(entries: readonly CalendarEntry[], today: IsoDate, salaryCategoryIds: ReadonlySet<string>): IsoDate | null`
    — `source==='cashflow'`, `direction==='in'`, `occurrence.item.categoryId` kümede, `!settledAt`, `dueDate > today`
    olanların en erken `dueDate`'i. Liste zaten sıralı; ilk eşleşen.
  - `dueBefore(entries: readonly CalendarEntry[], end: IsoDate, keep?: ReadonlySet<string>): CalendarEntry[]`
    — `direction==='out'`, `(!settledAt || keep.has(key))`, `dueDate < end`.
  - `salaryCategoryIds(categories: readonly Category[]): Set<string>` — ad eşleşmesi (Global Constraints), `kind !== 'expense'`.

- [ ] **Step 1: Failing testler** (`item` yardımcısına isteğe bağlı `categoryId` parametresi ekle)

```ts
describe('nextPayday', () => {
  const pay = { ...item('Maaş', 'income', 4000000, '2026-11-20'), categoryId: 'c-maas' }
  const ids = new Set(['c-maas'])
  it('bugünden sonraki ilk alınmamış maaş', () => {
    const cal = buildCalendar([], [pay], [], ...RANGE)
    expect(nextPayday(cal, today, ids)).toBe('2026-11-20')
  })
  it('bugünkü maaş sayılmaz; sonraki ay', () => {
    const cal = buildCalendar([], [pay], [], ...RANGE)
    expect(nextPayday(cal, '2026-11-20', ids)).toBe('2026-12-20')
  })
  it('alınmış maaş atlanır', () => {
    const cal = buildCalendar([], [pay], [record({ itemId: 'Maaş', originalDate: '2026-11-20', completedAt: '2026-11-14' })], ...RANGE)
    expect(nextPayday(cal, today, ids)).toBe('2026-12-20')
  })
  it('kaydırılmış tarih kullanılır', () => {
    const cal = buildCalendar([], [pay], [record({ itemId: 'Maaş', originalDate: '2026-11-20', dueDate: '2026-11-19' })], ...RANGE)
    expect(nextPayday(cal, today, ids)).toBe('2026-11-19')
  })
  it('Maaş kategorisinde kalem yoksa null', () => {
    const cal = buildCalendar([], [salary], [], ...RANGE)
    expect(nextPayday(cal, today, ids)).toBeNull()
  })
})

describe('dueBefore', () => {
  it('maaş gününden önceki ödenmemiş çıkışlar; gecikmiş dahil, maaş günü hariç', () => {
    const cal = buildCalendar(
      [debt('Kredi', [inst(1, '2026-11-10', 410000), inst(2, '2026-11-20', 410000)])],
      [item('Kira', 'expense', 1500000, '2026-11-18'), salary],
      [],
      ...RANGE,
    )
    expect(dueBefore(cal, '2026-11-20').map((e) => [e.title, e.dueDate])).toEqual([
      ['Kredi', '2026-11-10'],
      ['Kira', '2026-11-18'],
    ])
  })
  it('ödenmiş hariç, keep içindeyse kalır', () => { /* inst(1) paid → yok; keep ile var */ })
})

it('salaryCategoryIds: ad eşleşmesi büyük/küçük harf ve boşluk duyarsız, gider kategorisi hariç', () => {
  // [{id:'a',name:' MAAŞ ',kind:'income'}, {id:'b',name:'Maaş',kind:'expense'}, {id:'c',name:'Ek gelir',kind:'income'}] → {'a'}
})
```

- [ ] **Step 2:** `npx vitest run src/domain/__tests__/calendar.spec.ts` → FAIL (fonksiyonlar yok)
- [ ] **Step 3:** Üç fonksiyonu `calendar.ts`'e ekle (`Category` tipi `./cashflow`'dan).
- [ ] **Step 4:** Aynı komut → PASS
- [ ] **Step 5: Commit** — `feat(domain): maaş gününü ve maaşa kadar ödemeleri hesapla`

### Task 2: UI — `PaydayCard` ve Özet'e bağlama

**Files:**
- Create: `src/components/PaydayCard.vue`
- Modify: `src/components/DashboardMonth.vue`, `src/views/DashboardView.vue`
- Test: `src/components/__tests__/DashboardMonth.spec.ts`

**Interfaces:**
- Consumes: Task 1'in üç fonksiyonu; `useCategoriesStore()` (`categories`, `loaded`, `load(force)`).
- Produces: `PaydayCard` props `{ entries: CalendarEntry[]; today: IsoDate; salaryIds: ReadonlySet<string> }`;
  içeride kendi `touched` kümesi ve `PaymentRow @toggled`.

- [ ] **Step 1: Failing testler** (`vi.mock('@/data/categories', () => ({}))` ekle; `setup`'ta categories store'a
  `[{ id: 'c-maas', name: 'Maaş', color: '#10b981', kind: 'income', sortOrder: 0 }]`, `loaded = true`;
  maaş kalemi `categoryId: 'c-maas'`, `startDate` = `addDays(today, 10)`, `frequency: 'once'`)

```ts
it('maaşa kadar kartı: tarih, gün ve toplam', () => {
  // Kredi (today, 410000) + Kira (today, 1500000) → "Maaşa kadar", "(10 gün)", toplam 19.100,00
})
it("maaş kaydı yoksa 'Maaş günü bilinmiyor' notu", () => { /* categoryId null */ })
it('kalemler varsayılan kapalı, "Kalemleri göster" ile açılır', async () => {})
it('gecikmiş varsa "gecikmiş" notu', () => { /* dueDate addDays(today,-3) taksit */ })
it('geçmiş ay seçiliyken kart yok', () => {})
```

- [ ] **Step 2:** `npx vitest run src/components/__tests__/DashboardMonth.spec.ts` → yeni testler FAIL
- [ ] **Step 3:** `PaydayCard.vue`:
  - `payday = nextPayday(entries, today, salaryIds)`; `items = payday ? dueBefore(entries, payday, touched) : []`;
    toplam = ödenmemiş `items` tutarları; gecikmiş = `dueDate < today` olanlar.
  - Başlık `Maaşa kadar · {formatTRDate(payday)} ({diffDays(...)} gün)` (`diffDays` argüman sırasını `dates.ts`'ten kontrol et);
    rakam `<MoneyText>` + " çıkacak"; gecikmiş > 0 ise `₺X gecikmiş` kırmızı küçük not; `items` boşsa "Maaşa kadar ödeme yok.".
  - "Kalemleri göster"/"Kalemleri gizle" butonu (`aria-expanded`), açıkken `ul.card` içinde `PaymentRow`.
  - `payday === null`: "Maaş günü bilinmiyor — Gelir-Gider'de maaşını 'Maaş' kategorisiyle ekle." + Gelir-Gider'e `RouterLink`.
  - `DashboardMonth`: takvim bitişini `max(ay sonu, addDays(today, 60))` yap (`PAYDAY_LOOKAHEAD_DAYS = 60`);
    `salaryIds = computed(() => salaryCategoryIds(categories.categories))`; `<PaydayCard v-if="isCurrent">` bilanço ile Yaklaşan arasında.
  - `DashboardView`: `load` içinde `categories.load(force)` de; `ready` `categories.loaded`'ı da bekler.
- [ ] **Step 4:** `npx vitest run` → tümü PASS; `npm run type-check` ve `npm run lint` temiz
- [ ] **Step 5: Commit** — `feat(ui): Özet'te maaşa kadar ödenecekler kartı`; `DESIGN.md` Faz 4 satırına "maaşa kadar ✅" ekle (aynı commit)
