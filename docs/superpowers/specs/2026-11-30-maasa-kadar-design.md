# Özet: "Maaşa kadar" kartı (Faz 4, "şu tarihe kadar ne lazım")

## Neden

Kullanıcının sorusu: **"Maaşa kadar idare eder miyim?"** Uygulama bakiyeyi bilmez; bu kart bir sonraki maaşa kadar
ödenecek toplamı ve kalemleri gösterir, kullanıcı hesabındaki parayla kafasında karşılaştırır.

## Hedefler / hedef dışı / anti-hedef

- Hedef: bugünden bir sonraki maaş gününe kadar ödenmemiş çıkışların (taksit + gider) toplamı ve listesi.
- Hedef dışı: "elimde şu an ₺X var" girişi (B seçeneği), elle tarih seçme, grafikler, arama, hızlı ekleme.
- Anti-hedef: banka bakiyesi tutmak. Hiçbir bakiye kaydedilmez (önceki karar korunur).

## Yaklaşımlar

- **A (kullanıcı seçti):** yalnızca çıkacak toplam + liste. Bakiye kararına dokunmaz, en basit.
- B: isteğe bağlı, kaydedilmeyen "elimdeki para" alanı → "maaştan önce kalacak". Sonraya bırakıldı.

## Kararlar (kullanıcı)

- Maaş tarihi, kullanıcının Gelir-Gider'e girdiği maaş kaydından gelir; ekranda ayrıca tarih seçilmez.
- Maaş, kategorisiyle tanınır: **"Maaş" adlı gelir kategorisindeki kalemler** (önerilen kategori). DB değişikliği yok.

## Kararlar (benim önerim)

- Maaş günü = bugünden sonraki (bugün dahil değil) ilk **alınmamış, atlanmamış** Maaş tekrarının tarihi
  (birden çok maaş kalemi varsa en erken olanı). 60 gün içinde bakılır.
- Kategori eşleşmesi büyük/küçük harf ve baştaki/sondaki boşluk duyarsız (`tr` locale).
- Rakam: vadesi bugünden önce olanlar dahil, **maaş gününden önce** (`dueDate < maaş günü`) vadesi gelen
  ödenmemiş taksit + giderler. Maaş günündeki ödemeler hariç (maaştan çıkar). Gecikmiş varsa altta "₺X gecikmiş" notu.
- Yer: Özet → Bu ay, bilanço kartı ile "Yaklaşan ödemeler" arasında; yalnızca içinde bulunulan ay seçiliyken.
- Görünüm:
  ```
  Maaşa kadar · 15 Ara (15 gün)
  8.450 ₺ çıkacak
  ₺1.200 gecikmiş                      (varsa)
  Kalemleri göster ▾                   (varsayılan kapalı; PaymentRow listesi)
  ```
- Maaş kaydı bulunamazsa kart: "Maaş günü bilinmiyor — Gelir-Gider'de maaşını 'Maaş' kategorisiyle ekle."
- Rakam gizleme `MoneyText` ile otomatik uygulanır.

## Builder'a kalan

- Domain (`src/domain/calendar.ts`, saf + testli): `nextPayday(entries, today)` ve
  `dueBefore(entries, end)`; Maaş tanıma için `CalendarEntry`'ye kategori bilgisi ya da occurrence üzerinden kategori id.
- `DashboardMonth` takvim aralığını bugün + 60 güne kadar uzatmalı.
