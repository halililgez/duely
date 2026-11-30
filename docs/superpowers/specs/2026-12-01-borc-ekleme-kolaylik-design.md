# Borç ekleme: seçili ay, kredi kartı, tek ödeme

## Neden

Borç eklemek zahmetli: form hep bugünün tarihiyle açılıyor (başka ay açıkken eklenen borcun tarihini elle
değiştirmek gerekiyor) ve tek seferlik borçlar (kredi kartı ekstresi) için taksit sayısına 1 yazmak gerekiyor.
Hedef: borç ekleme daha kolay ve kullanıcı dostu.

## Hedefler / hedef dışı / anti-hedef

- Hedef: Borçlar ekranında açık olan ay, formda ilk ödeme tarihine otomatik gelsin.
- Hedef: "Kredi kartı" türü; "Tek ödeme / Taksitli" seçimi; tek ödemede yalnızca tutar + tarih.
- Hedef dışı: kart limiti/ekstre kesim günü takibi, asgari ödeme, gelir-gider formunda ay ön seçimi.
- Anti-hedef: tek ödemeli borçlar için ayrı bir veri modeli (takvim/grafikler/Maaşa kadar ayrı yol izlemek zorunda kalır).

## Yaklaşımlar

- **A (seçildi):** tek ödeme = 1 taksitli borç; yalnızca form ve gösterim değişir. Domain/takvim aynen çalışır.
- B: ayrı "tek seferlik borç" tablosu/modeli. Gereksiz iş, her hesapta iki yol. Seçilmedi.

## Kararlar (kullanıcı onayladı)

- `debt_type` enum'una `credit_card` eklenir (migration; kullanıcı SQL Editor'da çalıştırır, yayından önce). Etiket "Kredi kartı".
- Formda tür altında "Tek ödeme / Taksitli" seçimi. Kredi kartı seçilince "Tek ödeme"ye geçer (değiştirilebilir);
  diğer türlerde varsayılan "Taksitli". Düzenlemede `installmentCount === 1` ise "Tek ödeme" açılır.
- Tek ödemede yalnızca **Tutar** ve **Ödeme tarihi** görünür; taksit sayısı, ödeme günü, taksit/toplam seçimi,
  hafta sonu kaydırma ve "daha önce ödenmiş" gizlenir. Kayıt: count 1, ödeme günü = tarihin günü, kaydırma kapalı.
- Varsayılan tarih: açık ay bu aysa bugün; başka aysa o ayda bugünün günü (ayda yoksa son gün).
  "Borç ekle" düğmesi açık ayı `?ay=` ile forma iletir; geçersiz/yoksa bugün.
- Detayda ve Genel listesinde 1 taksitli borç "1/1 taksit" yerine "Tek ödeme" olarak gösterilir.

## Builder'a kalan

- Bileşen yerleşimi ve metinlerin küçük ayrıntıları; testler (varsayılan tarih, mod geçişi, kayıt verisi).
