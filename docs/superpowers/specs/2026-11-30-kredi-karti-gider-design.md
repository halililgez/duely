# Kredi kartı = tek seferlik gider (Faz 3 kapsam değişikliği)

## Neden

Kullanıcı kredi kartını ayrı bir varlık olarak görmüyor: kart, o ayın tek bir ödemesidir ("kart ödemesi").
Taksitli olanlar krediler ve onlar zaten Borçlar'da. Uygulamanın odağı o ayın bilançosu.

## Kararlar

- Kart ödemesi Gelir-Gider'e normal gider olarak girilir: tek ay → "Tek sefer"; birden çok ay → "Aylık" +
  bitiş tarihi, farklı tutarlı ay tek tekrar düzenlemesiyle değiştirilir (Faz 2'de var).
- Kartlar sekmesi, `/kartlar` rotası ve `CardsView` kaldırılır. Alt menü: Özet, Borçlar, Gelir-Gider, Ayarlar.
- Önerilen kategorilere "Kredi kartı" (gider) eklenir.
- `docs/DESIGN.md`: kart tabloları ve `payment_card_id` çıkar, kart iş kuralları çıkar, fazlar güncellenir
  (Faz 3: kartları kaldırma + Borçlar'da Bu ay / Genel geçişi; Faz 4: aylık bilanço dashboard'u).

## Yaklaşımlar

- **Seçilen — kart = gider:** yeni tablo/ekran yok, aylık bilançoya doğal olarak girer.
- Ayrı kart tabloları (`credit_cards` + aylık ödeme): kullanıcının "kart ayrı bir şey değil" bakışıyla çelişir.
- Kartı borç türü olarak tutmak: borç toplamına ve borçsuzluk tarihine karışır.

## Kapsam dışı

Ekstre, kesim günü, limit, kısmi ödeme, kart taksitli alışverişleri, tahmini ekstre.
