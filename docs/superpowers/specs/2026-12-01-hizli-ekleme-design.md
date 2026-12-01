# Hızlı harcama ekleme (Faz 4)

## Neden

Kullanıcı harcamayı yaptıktan hemen sonra (market, yemek, yakıt) birkaç saniyede girmek istiyor. Bu harcamalar
hiçbir planlı kalemde yazılı değil; girilince bu ayın kalanından düşmeli. Bugün bunun için Gelir-Gider'e gidip
uzun formu açmak ve sıklığı "Tek sefer"e çevirmek gerekiyor.

## Hedefler / hedef dışı / anti-hedef

- Hedef: ana ekranlardan tek dokunuşla açılan kısa "Harcama ekle" formu; kayıt bu ayın bilançosuna anında yansır.
- Hedef dışı: gelir için hızlı giriş, bütçeye bağlı harcama (planlı kalemden düşme), ana ekran kısayolu
  (iPhone desteklemiyor), fiş/fotoğraf, geri al.
- Anti-hedef: hızlı girişlerin Kayıtlar listesinde kira/maaş gibi planlı kalemleri boğması; veritabanı değişikliği.

## Yaklaşımlar

- **A (kullanıcı seçti):** Özet, Borçlar ve Gelir-Gider ekranlarında sağ altta yüzen "+" düğmesi; mevcut
  `BottomSheet` içinde kısa form. Ekran değişmez.
- B: A + PWA ana ekran kısayolu. Kullanıcının telefonu iPhone; iOS desteklemiyor. Seçilmedi.
- C: Mevcut Gelir-Gider formunu "Tek sefer" varsayılanıyla kısaltmak. Ekran değişimi ve fazla alan kalıyor. Seçilmedi.

## Kararlar (kullanıcı)

- Hızlı girilen harcama ayrı bir tek seferlik giderdir; planlı kalemlere bağlanmaz, bu ayın kalanından düşer.
- Giriş noktası: sağ altta "+" ve alttan açılan form (A).

## Kararlar (benim önerim)

- **Kayıt biçimi:** `kind: 'expense'`, kural `frequency: 'once'`, `startDate` = seçilen tarih, `isActive: true`;
  ardından aynı tarih için tekrar kaydı `completedAt` = o tarih (ödendi). Yeni tablo/kolon yok.
  İkinci yazma başarısız olursa kalem ödenmemiş olarak kalır; hata bildirimi gösterilir (kullanıcı listeden işaretleyebilir).
- **Form alanları (sırayla):**
  - Tutar (zorunlu, `MoneyInput`); form açılınca bu kutu odaklanır (iOS klavyeyi açmayabilir; dokunma yeterli).
  - "Ne için?" adı (isteğe bağlı). Boşsa ad = seçilen kategorinin adı, kategori de yoksa "Harcama".
  - Kategori: gider/her ikisi türündeki kategoriler çip olarak, tek seçim, isteğe bağlı.
  - Tarih: varsayılan bugün; tarih kutusu, en fazla bugün (harcama sonrası giriş).
  - "Kaydet". Başarıda form kapanır, "Harcama eklendi" bildirimi; form bir sonraki açılışta boş gelir.
- **Düğme:** Özet, Borçlar, Gelir-Gider sekmelerinde; alt çubuğun üstünde, sağda yuvarlak "+" (`aria-label="Harcama ekle"`).
  Gelir-Gider'deki mevcut başlık "+" (planlı kayıt ekleme) kalır.
- **Kayıtlar listesi:** tek seferlik kalemler "Gelirler/Giderler"den ayrılıp en altta "Tek seferlik" bölümünde,
  tarihe göre en yeni üstte listelenir.
- Rakam gizleme: formda girilen tutar kullanıcının kendi girdisi olduğundan gizlenmez.

## Builder'a kalan

- Düğmenin tam konumu/gölgesi (alt çubuk ve güvenli alanla çakışmamalı), çip görünümü.
- Düğmeyi tek bir paylaşılan bileşen olarak mı, `App`/düzen seviyesinde rota meta'sıyla mı koyacağı.
- Testler: kayıt biçimi (once + completed), boş ad kuralı, gelecek tarih reddi, Kayıtlar'da bölüm ayrımı.
