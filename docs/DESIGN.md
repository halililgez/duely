# Duely — Tasarım

Tek kullanıcılı kişisel borç & bütçe takip PWA'sı. Arayüz Türkçe, para birimi TL, saat dilimi Europe/Istanbul,
sayı formatı tr-TR. Bildirim/hatırlatma yok.

## Mimari

| Parça | Teknoloji | Nerede |
|---|---|---|
| Uygulama | Vue 3 + Vite + TS, Pinia, Vue Router, Tailwind v4, vite-plugin-pwa | Vercel (Hobby) |
| Veri | IndexedDB (Dexie) | Cihaz |
| Yedek | Elle dışa/içe aktarılan sürüm numaralı JSON dosyası | Kullanıcı |

Sunucu kodu, veritabanı hizmeti ve giriş yok. `src/data/` IndexedDB'ye erişir ve tablolar arası kuralları
transaction içinde uygular (borç + taksit planı birlikte yazılır, silmeler bağlı kayıtları da siler).
Hesaplama mantığı (taksit planı, tekrar kuralları, ekstre tahmini, özetler) `src/domain/` altında saf
TypeScript fonksiyonlarıdır ve Vitest ile test edilir. Taşıma ve yedek adımları: [README](../README.md).

## Para ve tarih kuralları

- Tutarlar **kuruş cinsinden tam sayı** olarak saklanır ve hesaplanır (`src/domain/money.ts`), float aritmetiği
  yapılmaz. Bölmede kalan kuruş son taksite eklenir.
- Vade tarihleri `date` (`'YYYY-MM-DD'` string olarak taşınır, `Date` nesnesine çevrilmez → saat dilimi kayması yok).
  "Bugün" Europe/Istanbul'a göre hesaplanır.
- Ayın olmayan günü (31 vb.) → ayın son günü. Hafta sonu kaydırma kayıt bazında opsiyonel (pazartesiye; resmi tatil yok).

## Domain modeli (tablolar)

Tüm kayıtlarda `id` (UUID) vardır; borç ve gelir/gider kalemlerinde ayrıca `createdAt`. Alan adları kodda
camelCase'dir.

```
categories            name, color, icon, kind: income|expense|both

debts                 name, type: bank_loan|credit_card|installment_purchase|personal|other, creditor?, principal?,
                      installment_count, installment_amount, first_due_date, payment_day,
                      shift_weekend, category_id?, notes?, is_archived
  debt_installments   debt_id, seq, due_date, amount, paid_at?, paid_amount?

cashflow_items        kind: income|expense, name, amount, category_id?,
                      frequency: once|weekly|monthly|yearly, interval, day_of_month?, day_of_week?,
                      month_of_year?, start_date, end_date?, is_active
  cashflow_occurrences item_id, original_date, amount?, due_date?, completed_at?, is_skipped
                      (tekrarlar sanal üretilir; yalnızca işaretlenen/düzenlenen tekrar kaydedilir)
```

`src/domain/calendar.ts` iki kaynağı (borç taksiti, gelir-gider tekrarı) tek `CalendarEntry`
listesinde birleştirir; dashboard, yaklaşanlar ve "şu tarihe kadar ne lazım" bunu kullanır.

### İş kuralları
- Borçta esas kaynak taksit tutarıdır; toplam = taksitler toplamı; ana para opsiyonel bilgi.
  Faizsiz borçta toplam girilirse taksit tutarı hesaplanır.
- Borç oluştururken "ödenmiş taksit sayısı" ilk N taksiti ödendi işaretler.
- Taksit "ödendi" işareti geri alınabilir; tek ödemedir, ödenen tutar düzenlenebilir.
- Kredi kartı ayrı bir varlık değildir (limit/ekstre takibi yok). Kart borcu Borçlar'a "Kredi kartı" türünde
  **Tek ödeme** olarak (tutar + tarih; 1 taksitli borç) ya da istenirse taksitli eklenir; Gelir-Gider'de gider
  olarak girmek de mümkündür ("Kredi kartı" kategorisi).
- Borç formu Borçlar ekranında açık olan ayı (`?ay=`) ilk ödeme tarihine ön seçer.
- Uygulamanın odağı o ayın bilançosudur. Ekranlar iki modlu düşünülür: **Bu ay** (varsayılan) ve **Genel**
  (toplam kalan borç, borçsuzluk tarihi, gidişat).

## Klasör yapısı

```
duely/
├─ src/
│  ├─ domain/        saf hesaplama: money, dates, debt, recurrence, cashflow, calendar (+ *.test.ts)
│  ├─ data/          IndexedDB şeması, tablo bazında erişim fonksiyonları, yedek
│  ├─ stores/        Pinia (ui, debts, cashflow, categories)
│  ├─ views/         sayfalar
│  ├─ components/    ortak bileşenler (Money, TabBar, ProgressBar, ...)
│  └─ router/
├─ scripts/          Supabase'den taşıma sorgusu
├─ .github/workflows/     ci
└─ docs/
```

## Fazlar

0. İskelet: Vue/Tailwind/PWA, tab bar, karanlık mod, rakam gizleme, para/tarih yardımcıları + testler
1. Borçlar (plan üretici + testler)
2. Gelir/Gider + kategoriler (tekrar motoru + testler)
3. Kredi kartı ayrı özellik olmaktan çıkar (Gelir-Gider gideri); Borçlar'da **Bu ay / Genel** geçişi
4. Dashboard: aylık bilanço (Bu ay / Genel), yaklaşanlar, borçsuzluk, maaşa kadar, grafikler, kolay borç ekleme, arama, hızlı ekleme ✅
5. Canlı ortam: Vercel deploy, CI ✅
6. Cihazda veri: Supabase ve giriş kaldırıldı, elle yedek ✅
