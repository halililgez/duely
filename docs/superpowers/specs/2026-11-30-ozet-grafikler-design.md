# Özet → Genel: grafikler (Faz 4)

## Neden

Uygulamanın iki sorusu: "ay sonunda ne kalacak" ve "ne zaman borçsuz kalacağım". Genel görünümü bunları şu an
tek rakamla söylüyor; grafikler zamana yayar: borcun nasıl eriyeceği ve hangi ayların sıkışık geçeceği.

## Hedefler / hedef dışı / anti-hedef

- Hedef: Genel görünümüne iki grafik: **Borç erimesi** ve **Aylık akış**.
- Hedef dışı: kategori pastası (sabit kalemler, mobilde okunmaz), animasyon, yakınlaştırma, grafik kütüphanesi.
- Anti-hedef: bakiye/devreden tutar göstermek (önceki karar); rakam gizleme açıkken tutar göstermek.

## Yaklaşımlar

- **A (kullanıcı seçti):** kendi SVG bileşenleri, veri `src/domain/` saf fonksiyonlarında. Ek yük yok, koyu mod ve
  rakam gizleme mevcut düzenle, testlenebilir.
- B: Chart.js + vue-chartjs. ~70 KB, canvas (tema/gizleme JS'te, jsdom'da test yok). Seçilmedi.

## Kararlar (kullanıcı)

- İki grafik: Borç erimesi (eğri) ve Aylık akış (gelir/çıkış çubukları + kalan). Kategori pastası ve bakiye çizgisi yok.
- Mevcut kartın altında, sırayla.

## Kararlar (benim önerim)

- **Borç erimesi verisi** (`debtBurndown(debts, today)`):
  - Arşivlenmemiş borçların ödenmemiş taksitleri; ilk nokta "Bugün" = bunların toplamı (gecikmiş dahil).
  - Sonra bu aydan borçsuzluk ayına kadar her ay sonu için nokta: vadesi o ay sonundan sonra olan ödenmemiş taksitlerin
    toplamı (her şeyin zamanında ödendiği varsayımı). Son nokta 0.
  - Aktif borç yoksa grafik yerine düz metin: "Aktif borç yok."
- **Aylık akış verisi** (`monthlyFlow(entries, month, today)`): bu ay dahil önceki 3 ay + sonraki 3 ay (6 ay).
  Her ay `monthBalance`'tan: gelir = `income.expected`, çıkış = `expense.expected + installments.expected`,
  kalan = `leftover`. Bilanço kartıyla aynı rakamlar (beklenen), tutarlılık için.
- **Görünüm:**
  - Erime: alan dolgulu çizgi; sol üstte bugünkü toplam, sağ altta "<ay yıl> borçsuz"; x ekseninde ilk/orta/son ay
    etiketi. Dokunma etkileşimi yok.
  - Akış: her ay iki çubuk (gelir yeşil/brand, çıkış gri); bu ay vurgulu; altında ay kısaltması.
    Bir aya dokununca altındaki satır o ayı gösterir: "Kasım: Gelir ₺X · Çıkış ₺Y · Kalan ₺Z" (kalan < 0 kırmızı).
    Varsayılan seçili ay: bu ay.
  - Ölçek: her grafikte en büyük değere göre; tüm değerler 0 ise boş durum metni.
- **Rakam gizleme:** tutarlar yalnızca `MoneyText` ile basılır (gizlenir); çubuk/eğri şekilleri kalır (yalnızca oran).
- **Erişilebilirlik:** her `<svg>` `role="img"` + özet `aria-label`; ay çubukları `button` (klavye ile seçilebilir).
- Bileşenler: `DebtBurndownChart.vue`, `MonthlyFlowChart.vue`; `DashboardOverview.vue` ikisini kartın altına ekler.
  Takvim `DashboardOverview`'da 6 aylık akış için önceki 3 ve sonraki 3 ayı kapsayacak aralıkta kurulur.

## Builder'a kalan

- SVG ölçüleri (viewBox, çubuk aralığı), eksen etiketi biçimi (`formatTRMonth` kısaltması), renk tonları.
- Domain fonksiyonları için testler: erime noktaları (gecikmiş, arşivli, kapanmış borç), akış ayları (sınırlar, gecikmiş).
