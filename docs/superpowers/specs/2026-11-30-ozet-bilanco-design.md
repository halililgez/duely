# Özet: ayın bilançosu ve yaklaşan ödemeler (Faz 4, ilk parça)

## Neden

Uygulamanın ana sorusu: **"Bu ayın sonunda elimde ne kalacak?"** Özet ekranı bunu en üstte tek rakamla cevaplar,
altında rakamın nereden geldiğini ve önümüzdeki günlerde ne ödeneceğini gösterir.

## Hedefler / hedef dışı

- Hedef: ayın bilançosu (Bu ay / Genel), yaklaşan ödemeler; ortak takvim listesi (sonraki parçalar da kullanacak).
- Hedef dışı (sonraki parçalar): "şu tarihe kadar ne lazım", grafikler, arama, hızlı ekleme.
- Anti-hedef: banka bakiyesi / devreden tutar. Rakam yalnızca o ayın akışıdır (kullanıcı kararı).

## Kararlar (kullanıcı)

- En üst rakam: **Ay sonunda kalacak = ayın beklenen geliri − ayın beklenen gideri − ayın taksitleri.**
  Kart ödemeleri gider olarak bunun içinde. Önceki aylardan devir yok.
- Yaklaşım: ortak takvim listesi (`src/domain/calendar.ts`).

## Kararlar (öneri olarak sunuldu, itiraz edilmedi)

- Ay değiştirici; geçmiş ay "Ay sonunda kalan", içinde bulunulan ve gelecek ay "Ay sonunda kalacak".
- Altında üç satır: Gelir (alınan), Gider (ödenen), Taksit (ödenen).
- Önceki aylardan ödenmemiş taksit + gider: rakama girmez; varsa kırmızı uyarı satırı
  "Önceki aylardan ödenmemiş ₺X" (yalnızca içinde bulunulan ay seçiliyken).
- Yaklaşan ödemeler: bugün dahil 7 gün (bugün … bugün+6), ödenmemiş taksit ve giderler, tarih sırası; gelir yok.
  Satırda yuvarlak işaret (tek dokunuş tam tutar ödendi; Gelir-Gider ve Borçlar'daki ile aynı davranış).
- Özet'te Bu ay / Genel. Genel: toplam kalan borç, borçsuzluk tarihi, gecikmiş toplamı (taksit + gider).

## Takvim modeli

```ts
// src/domain/calendar.ts
interface CalendarEntry {
  key: string                        // 'inst:<installmentId>' | 'cf:<itemId>|<originalDate>'
  source: 'installment' | 'cashflow'
  direction: 'in' | 'out'            // taksit ve gider 'out', gelir 'in'
  title: string                      // borç adı | kalem adı
  dueDate: IsoDate
  amount: Kurus                      // beklenen
  settledAt: IsoDate | null          // ödendi/alındı tarihi
  settledAmount: Kurus | null        // taksitte paidAmount ?? amount; gelir-giderde amount
  debtId?: string; installment?: Installment; occurrence?: Occurrence   // işaretleme ve gezinme için
}
buildCalendar(debts, items, records, from, to): CalendarEntry[]   // arşivli borç ve atlanan tekrar hariç
monthBalance(entries, month, today): { income, expense, installments: KindTotals; leftover; overdueBefore }
upcomingPayments(entries, today, days = 7): CalendarEntry[]
```

`KindTotals` Gelir-Gider'deki tiptir (`expected`, `done`, `remaining`); taksitte `done` = ödenen `paidAmount`.

## Benim kararlarım

- Gecikmiş arama penceresi: önceki 12 ay (daha eskisi gelir-gider için üretilmez; taksitlerin hepsi zaten bellekte).
- Ekran iki store'u (borçlar, gelir-gider) yükler; biri hata verirse tek hata kartı + "Tekrar dene".
- Genel görünümü grafik içermez; grafikler sonraki parçada buraya eklenir.
