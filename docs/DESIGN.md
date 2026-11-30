# Duely — Tasarım

Tek kullanıcılı kişisel borç & bütçe takip PWA'sı. Arayüz Türkçe, para birimi TL, saat dilimi Europe/Istanbul.

## Mimari

| Parça | Teknoloji | Canlı ortam |
|---|---|---|
| Frontend | Vue 3 + Vite + TS, Pinia, Vue Router, Tailwind v4, vite-plugin-pwa | Vercel (Hobby) |
| API | ASP.NET Core (.NET 10) Minimal API, EF Core + Npgsql | Google Cloud Run (max 1 instance) |
| Veritabanı | PostgreSQL | Neon (free); lokal için `dev` branch'i |
| Hatırlatma tetikleyici | `POST /api/internal/reminders/run` | Google Cloud Scheduler, saatlik |

- Vercel `/api/*` isteklerini Cloud Run'a rewrite eder → tek origin, cookie `SameSite=Strict`, CORS yok.
- Cloud Run istek dışında CPU vermediği için BackgroundService yok; hatırlatma endpoint'i idempotenttir (`NotificationLog` unique index).
- Hatırlatma saati tam saat seçilir (saatlik tetik, Neon compute kotası için).

## Güvenlik

- Kayıt yok. `ADMIN_USERNAME` + `ADMIN_PASSWORD_HASH` env'den gelir, açılışta `Users` tablosuna seed/upsert edilir.
  Hash üretmek: `dotnet run --project backend/src/Duely.Api -- hash-password`.
- Cookie auth: `HttpOnly`, `Secure`, `SameSite=Strict`, 30 gün sliding. API 401 döner (redirect yok).
- Login: IP başına dakikada 5 deneme. IP `X-Forwarded-For`'dan okunur (Vercel/Cloud Run proxy).
- Değişiklik yapan tüm isteklerde `X-Requested-With: duely` header'ı zorunlu (CSRF için ek katman).
- Internal endpoint `X-Internal-Secret` header'ı ile korunur.

## Domain modeli

```
User (Id, Username, PasswordHash)
AppSettings (tek satır) ReminderDaysBefore, ReminderHour, NotifyOverdue

Category (Id, Name, Color, Icon, Kind: Income|Expense|Both)

Debt (Id, Name, Type: BankLoan|InstallmentPurchase|PersonalDebt|Other, Creditor?, Principal?,
      InstallmentCount, InstallmentAmount, FirstDueDate, PaymentDay, ShiftWeekendToMonday,
      CategoryId?, Notes?, IsArchived, CreatedAt)
  └─< DebtInstallment (Id, DebtId, Seq, DueDate, Amount, PaidAt?, PaidAmount?)

CreditCard (Id, Name, Bank?, Limit, StatementDay, DueDay, ShiftWeekendToMonday, Color, IsArchived)
  ├─< CardStatement (Id, CardId, Period YYYY-MM, StatementDate, DueDate, TotalAmount, MinimumPayment)
  │     └─< StatementPayment (Id, StatementId, Amount, PaidAt)
  └─< CardInstallmentPurchase (Id, CardId, Description, TotalAmount, InstallmentCount,
                               InstallmentAmount, FirstStatementPeriod, CategoryId?)

CashFlowItem (Id, Kind: Income|Expense, Name, Amount, CategoryId?, PaymentCardId?,
              Frequency: Once|Weekly|Monthly|Yearly, Interval, DayOfMonth?, DayOfWeek?, MonthOfYear?,
              StartDate, EndDate?, IsActive)
  └─< CashFlowOccurrence (Id, ItemId, OriginalDate, Amount?, DueDate?, CompletedAt?, IsSkipped)
      (tekrarlar sanal üretilir; yalnızca işaretlenen/düzenlenen tekrar kaydedilir)

PushSubscription (Id, Endpoint UNIQUE, P256dh, Auth, UserAgent, CreatedAt)
NotificationLog (Id, SourceType, SourceId, DueDate, Kind: Before|DueDay|Overdue, SentOn)
```

`PaymentCalendarService` üç kaynağı (taksit, ekstre/tahmini ekstre, gelir-gider tekrarı) tek `CalendarEntry`
listesinde birleştirir; dashboard, yaklaşanlar, "şu tarihe kadar ne lazım" ve hatırlatmalar bunu kullanır.

### Kurallar
- Para her yerde `decimal` / `numeric(18,2)`. Bölmede kuruş farkı son taksite eklenir.
- Ayın olmayan günü (31 vb.) → ayın son günü. Hafta sonu kaydırma kayıt bazında opsiyonel (resmi tatil yok).
- Borçta esas kaynak taksit tutarıdır; toplam = taksitler toplamı; ana para opsiyonel bilgi.
- Borç oluştururken "ödenmiş taksit sayısı" ilk N taksiti ödendi işaretler.
- Karttan ödenen gider (`PaymentCardId`) aylık özette ayrı ödeme sayılmaz, kartın tahmini ekstresine eklenir.
- Ekstresi girilmemiş dönem için tahmini tutar "tahmini" etiketiyle kullanılır.
- Kart ekstresi kısmi ödeme destekler; borç taksiti tek ödemedir (tutar düzenlenebilir).
- Hatırlatma: global ayar (varsayılan 3 gün önce + ödeme günü, 09:00), gecikmişler için günde bir.

## API

Tümü `/api` altında, `/health` ve login hariç korumalı.

```
Auth        POST /auth/login · POST /auth/logout · GET /auth/me
Kategori    GET|POST /categories · PUT|DELETE /categories/{id}
Borç        GET /debts · GET /debts/{id} · POST /debts/preview · POST /debts
            PUT|DELETE /debts/{id} · POST /debts/{id}/archive
            PUT /installments/{id} · POST|DELETE /installments/{id}/payment
Kart        GET|POST /cards · GET|PUT|DELETE /cards/{id} · GET /cards/{id}/projection?months=6
            GET|POST /cards/{id}/statements · PUT|DELETE /statements/{id}
            POST /statements/{id}/payments · DELETE /statement-payments/{id}
            GET|POST /cards/{id}/purchases · PUT|DELETE /card-purchases/{id}
Gelir/Gider GET|POST /cashflow · PUT|DELETE /cashflow/{id}
            GET /cashflow/occurrences?from=&to=&kind=
            POST|DELETE /cashflow/{id}/occurrences/{date}/complete · PUT /cashflow/{id}/occurrences/{date}
Dashboard   GET /dashboard/summary?month= · /upcoming?days= · /needed-until?date= · /debt-free · /charts?months=
Arama       GET /search?q=
Ayarlar     GET|PUT /settings
Push        GET /push/vapid-key · POST|DELETE /push/subscriptions · POST /push/test
Internal    POST /internal/reminders/run
```

## Fazlar

0. İskelet + auth + app shell (tab bar, karanlık mod, rakam gizleme)
1. Borçlar (plan üretici + testler)
2. Gelir/Gider + kategoriler (tekrar motoru + testler)
3. Kredi kartları (ekstre, kısmi ödeme, taksit projeksiyonu + testler)
4. Dashboard, arama, hızlı ekleme, grafikler
5. PWA + Web Push + hatırlatma endpoint'i
6. Canlı ortam: Cloud Run, Vercel, Neon, Scheduler, haftalık şifreli yedek
