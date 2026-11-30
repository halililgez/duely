# Duely — Tasarım

Tek kullanıcılı kişisel borç & bütçe takip PWA'sı. Arayüz Türkçe, para birimi TL, saat dilimi Europe/Istanbul,
sayı formatı tr-TR. Bildirim/hatırlatma yok.

## Mimari

| Parça | Teknoloji | Nerede |
|---|---|---|
| Uygulama | Vue 3 + Vite + TS, Pinia, Vue Router, Tailwind v4, vite-plugin-pwa | Vercel (Hobby) |
| Veri + giriş | Supabase: PostgreSQL, Auth (email/şifre), Row Level Security | Supabase free |
| Bakım | GitHub Actions: keep-alive (projeyi uyanık tutar) + haftalık şifreli `pg_dump` | GitHub |

Sunucu kodu yok. Uygulama `supabase-js` ile doğrudan veritabanına konuşur; erişimi RLS korur.
Hesaplama mantığı (taksit planı, tekrar kuralları, ekstre tahmini, özetler) `src/domain/` altında saf
TypeScript fonksiyonlarıdır ve Vitest ile test edilir.

## Güvenlik

- Supabase Auth'ta kayıt (sign-up) kapalı; tek kullanıcı panelden elle oluşturulur.
- Her tabloda `user_id uuid not null default auth.uid()` + RLS: `user_id = auth.uid()` (select/insert/update/delete).
  Anon/publishable key uygulamada görünür; RLS sayesinde girişsiz kimse veri okuyamaz.
- Oturum supabase-js tarafından tutulur (localStorage). Service role key hiçbir zaman frontend'e/repoya girmez.
- Secret'lar `.env` (lokal) ve Vercel/GitHub secrets'ta; repoda yalnızca `.env.example`.

## Para ve tarih kuralları

- Veritabanında para `numeric(14,2)`. Uygulamada tutarlar **kuruş cinsinden tam sayı** ile hesaplanır
  (`src/domain/money.ts`), float aritmetiği yapılmaz. Bölmede kalan kuruş son taksite eklenir.
- Vade tarihleri `date` (`'YYYY-MM-DD'` string olarak taşınır, `Date` nesnesine çevrilmez → saat dilimi kayması yok).
  "Bugün" Europe/Istanbul'a göre hesaplanır.
- Ayın olmayan günü (31 vb.) → ayın son günü. Hafta sonu kaydırma kayıt bazında opsiyonel (pazartesiye; resmi tatil yok).

## Domain modeli (tablolar)

Tüm tablolarda ayrıca `id uuid pk`, `user_id`, `created_at` vardır.

```
categories            name, color, icon, kind: income|expense|both

debts                 name, type: bank_loan|installment_purchase|personal|other, creditor?, principal?,
                      installment_count, installment_amount, first_due_date, payment_day,
                      shift_weekend, category_id?, notes?, is_archived
  debt_installments   debt_id, seq, due_date, amount, paid_at?, paid_amount?

credit_cards          name, bank?, card_limit, statement_day, due_day, shift_weekend, color, is_archived
  card_statements     card_id, period ('YYYY-MM'), statement_date, due_date, total_amount, minimum_payment
    statement_payments statement_id, amount, paid_at
  card_purchases      card_id, description, total_amount, installment_count, installment_amount,
                      first_period ('YYYY-MM'), category_id?

cashflow_items        kind: income|expense, name, amount, category_id?, payment_card_id?,
                      frequency: once|weekly|monthly|yearly, interval, day_of_month?, day_of_week?,
                      month_of_year?, start_date, end_date?, is_active
  cashflow_occurrences item_id, original_date, amount?, due_date?, completed_at?, is_skipped
                      (tekrarlar sanal üretilir; yalnızca işaretlenen/düzenlenen tekrar kaydedilir)
```

`src/domain/calendar.ts` üç kaynağı (taksit, ekstre/tahmini ekstre, gelir-gider tekrarı) tek `CalendarEntry`
listesinde birleştirir; dashboard, yaklaşanlar ve "şu tarihe kadar ne lazım" bunu kullanır.

### İş kuralları
- Borçta esas kaynak taksit tutarıdır; toplam = taksitler toplamı; ana para opsiyonel bilgi.
  Faizsiz borçta toplam girilirse taksit tutarı hesaplanır.
- Borç oluştururken "ödenmiş taksit sayısı" ilk N taksiti ödendi işaretler.
- Taksit "ödendi" işareti geri alınabilir; tek ödemedir, ödenen tutar düzenlenebilir.
- Kart ekstresi birden çok kısmi ödeme alabilir.
- Karttan ödenen gider (`payment_card_id`) aylık özette ayrı ödeme sayılmaz, kartın tahmini ekstresine eklenir.
- Ekstresi girilmemiş dönem için tahmini tutar (taksitler + karta bağlı giderler) "tahmini" etiketiyle kullanılır.

## Klasör yapısı

```
duely/
├─ src/
│  ├─ domain/        saf hesaplama: money, dates, schedule, recurrence, card, calendar (+ *.test.ts)
│  ├─ data/          supabase client + tablo bazında erişim fonksiyonları
│  ├─ stores/        Pinia (auth, ui, debts, cards, cashflow, categories)
│  ├─ views/         sayfalar
│  ├─ components/    ortak bileşenler (Money, TabBar, ProgressBar, ...)
│  └─ router/
├─ supabase/migrations/   SQL şema + RLS
├─ .github/workflows/     ci, keep-alive, backup
└─ docs/
```

## Fazlar

0. İskelet: Vue/Tailwind/PWA, Supabase client, login + auth guard, tab bar, karanlık mod, rakam gizleme, para/tarih yardımcıları + testler
1. Borçlar (plan üretici + testler)
2. Gelir/Gider + kategoriler (tekrar motoru + testler)
3. Kredi kartları (ekstre, kısmi ödeme, taksit projeksiyonu + testler)
4. Dashboard (aylık özet, yaklaşanlar, "şu tarihe kadar", borçsuzluk, grafikler), arama, hızlı ekleme
5. Canlı ortam: Vercel deploy, GitHub Actions keep-alive + haftalık yedek, CI
