# Arama (Faz 4)

## Neden

Kullanıcı bir borcu ya da gelir-gider kalemini adıyla bulup açmak istiyor; kaydın hangi listede olduğunu
düşünmeden tek yerden.

## Hedefler / hedef dışı / anti-hedef

- Hedef: tek arama ekranı; borçlar ve gelir-gider kalemleri; sonuca dokununca kayıt açılır.
- Hedef dışı: ödeme geçmişinde/tarihe göre arama, sunucu tarafı arama, toplam/rapor.
- Anti-hedef: rakam gizleme açıkken tutar göstermek.

## Yaklaşımlar

- **A (seçildi):** `/ara` ekranı, başlıkta 🔍 ile açılır; iki başlıklı sonuç listesi.
- B: her listenin üstünde süzgeç kutusu. Kaydın yerini bilmeyi gerektirir. Seçilmedi.

## Kararlar (kullanıcı onayladı)

- 🔍 Özet, Borçlar ve Gelir-Gider ana ekranlarının başlığında ("+" yanında).
- `/ara` (`name: 'search'`, başlık "Ara", geri düğmesi var). Kutu otomatik odaklanır; sorgu `?q=` ile URL'de.
- Boş sorgu: "Borç ya da kayıt adı yaz". Eşleşme yok: "Sonuç yok".
- Eşleşme: Türkçe küçük harf + Türkçe karakter katlama (ı/i, ş/s, ç/c, ğ/g, ö/o, ü/u); alt dize.
- Borçta alanlar: ad, kime/nereye, not, tür etiketi. Kalemde: ad, kategori adı, not.
- Sonuçlar "Borçlar" ve "Gelir-Gider" başlıklarıyla. Borç satırı: ad, tür, kalan tutar ("Tek ödeme" gerekiyorsa);
  kapanmış/arşivli sonda, soluk, "Kapandı"/"Arşiv". Kalem satırı: ad, kategori, tutar, tekrar ("Aylık" vb.);
  pasif kalemler sonda, soluk.
- Tutarlar `MoneyText` ile (gizlenir). Borç → `debt`, kalem → `cashflow-edit`.
- Tüm arama istemcide, store'larda yüklü veri üzerinde.

## Builder'a kalan

- Çok kelimeli sorgu (benim önerim: her kelime bir alanda geçmeli), sıralama (önce ad başında eşleşenler).
