# Cihazda veri: Supabase ve giriş kaldırılır

## Neden

Uygulama tek kullanıcılı ve tek cihazda (telefon) kullanılıyor. Bulut veritabanı, giriş, keep-alive ve haftalık
yedek bu kullanım için gereksiz yük. Uygulama sadeleşecek.

## Hedefler / hedef dışı / anti-hedef

- Hedef: veri IndexedDB'de; uygulama doğrudan açılır; elle dışa/içe aktarma; mevcut kayıtlar taşınır.
- Hedef dışı: cihazlar arası senkron, otomatik/bulut yedek, şifreleme.
- Anti-hedef: taşımada ya da içe aktarmada veri kaybı; yarım yazılmış borç planı; bozuk bir dosyanın mevcut veriyi
  silmesi.

## Yaklaşımlar

- **A (seçildi): IndexedDB + Dexie.** Tablo yapısı korunur, transaction var. Bedeli küçük bir bağımlılık.
- B: tek `localStorage` JSON kaydı. En basiti; transaction yok, yarım yazma ve silinme riski daha yüksek.
- C: Supabase'de kalmak. Senkron ve otomatik yedek verir; tek cihazda karşılığı yok.

## Tasarım

- **Veri katmanı:** `src/data/{debts,cashflow,categories}.ts` dışa açtığı fonksiyon imzalarını korur, içi Dexie olur.
  View ve store'lar mümkün olduğunca değişmez.
- **Veritabanının yaptığı işler uygulamaya geçer:**
  - borç + taksit planı tek transaction (`save_debt`);
  - borç silinince taksitleri, kalem silinince tekrar kayıtları silinir; kategori silinince kalem kategorisiz kalır;
  - kategori adı benzersiz; `(kalem, orijinal tarih)` başına tek tekrar kaydı.
- **Giriş:** login ekranı, auth store, router koruması ve Ayarlar'daki "Hesap" bölümü kalkar.
- **Ayarlar → Yedek:** "Dışa aktar" (sürüm numaralı tek JSON dosyası), "İçe aktar" (dosya doğrulanır, onay sorulur,
  tüm veri tek transaction'da değiştirilir), son yedek tarihi; yedek eskiyse uyarı.
- **Kalıcılık:** `navigator.storage.persist()` istenir. Asıl güvence yedek dosyasıdır.
- **Taşıma:** Supabase SQL Editor'da çalıştırılacak tek bir sorgu, veriyi yedek dosyası biçiminde döndürür. Kullanıcı
  çıktıyı dosyaya kaydedip telefonda "İçe aktar" ile yükler. Kimlik bilgisi koda ya da sohbete girmez.
- **Temizlik:** `@supabase/supabase-js`, `supabase/`, `.env.example`, keep-alive ve backup workflow'ları, README ve
  `docs/DESIGN.md`'deki canlı ortam bölümleri. Ayarlar'daki "Tüm hakları saklıdır" MIT ile uyumlu hale getirilir.
- **Kullanıcının elle yapacakları:** taşımayı doğruladıktan sonra Supabase projesini, GitHub secrets'ı, eski yedek
  artifact'larını ve Vercel ortam değişkenlerini silmek.

## Sıra

Taşıma sorgusu, `supabase/` silinmeden önce hazırlanır. Yeni sürüm canlıya alınmadan önce kullanıcı yedek dosyasını
almış olmalıdır.

## Builder'a kalan

- Yedek uyarısının eşiği (öneri: 30 gün), dosya adı, Dexie testleri için `fake-indexeddb`.
